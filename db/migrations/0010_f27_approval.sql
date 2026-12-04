-- F27: status approval per batch (batch + varian) per produk. Hanya EXPAND (tabel/fungsi/pemicu baru).
-- batch_approval = status SAAT INI (denormalisasi berlabel: sumber kebenaran = batch_approval_history; status = hasil tindakan terakhir riwayat).
-- Kewenangan pejabat TIDAK dapat dibuktikan dari akun (akun Andev bersama): dicatat nama yang diketik + jabatan + akun penindak + waktu.
SET LOCAL lock_timeout = '5s';
CREATE TABLE batch_approval (
  approval_id  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  compile_id   bigint NOT NULL REFERENCES compile,
  batch_no     text   NOT NULL,
  variant      text   NOT NULL DEFAULT '',
  status       text   NOT NULL DEFAULT 'belum' CHECK (status IN ('belum','terverifikasi','disetujui')),
  status_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (compile_id, batch_no, variant)
);
CREATE TABLE batch_approval_history (
  history_id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  approval_id    bigint NOT NULL REFERENCES batch_approval,
  action         text   NOT NULL CHECK (action IN ('verifikasi','setujui','batal','reset_otomatis')),
  from_status    text   NOT NULL CHECK (from_status IN ('belum','terverifikasi','disetujui')),
  to_status      text   NOT NULL CHECK (to_status   IN ('belum','terverifikasi','disetujui')),
  officer_name   text,            -- nama pejabat yang DIKETIK (NULL hanya untuk reset otomatis)
  officer_title  text,            -- 'AD Lead Scientist' | 'AD Manager' | NULL (batal)
  note           text,
  actor_user_id  bigint REFERENCES app_user,   -- akun penindak (NULL = sistem)
  at_utc         timestamptz NOT NULL DEFAULT now(),
  CHECK ((action = 'reset_otomatis') = (actor_user_id IS NULL)),
  CHECK (action = 'reset_otomatis' OR length(btrim(coalesce(officer_name,''))) > 0),
  CHECK (action <> 'batal' OR length(btrim(coalesce(note,''))) > 0)
);
CREATE INDEX batch_approval_history_ap_idx ON batch_approval_history (approval_id, history_id);

-- Riwayat append-only, juga untuk pemilik.
CREATE FUNCTION batch_approval_history_ro() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN RAISE EXCEPTION 'batch_approval_history hanya boleh ditambah'; END $f$;
CREATE TRIGGER batch_approval_history_ro BEFORE UPDATE OR DELETE ON batch_approval_history FOR EACH ROW EXECUTE FUNCTION batch_approval_history_ro();

-- Aturan integritas: data run batch berubah/dihapus/ditimpa SESUDAH verifikasi/approval -> kembali 'belum' + catatan otomatis (riwayat tetap).
CREATE FUNCTION f27_reset_approval(p_compile bigint, p_batch_id bigint, p_variant text) RETURNS void LANGUAGE plpgsql AS $f$
DECLARE a record; bn text;
BEGIN
  SELECT batch_no INTO bn FROM batch WHERE batch_id = p_batch_id;
  SELECT approval_id, status INTO a FROM batch_approval WHERE compile_id=p_compile AND batch_no=bn AND variant=coalesce(p_variant,'') AND status <> 'belum' FOR UPDATE;
  IF FOUND THEN
    UPDATE batch_approval SET status='belum', status_at=now() WHERE approval_id=a.approval_id;
    INSERT INTO batch_approval_history(approval_id, action, from_status, to_status, note) VALUES (a.approval_id, 'reset_otomatis', a.status, 'belum', 'data berubah');
  END IF;
END $f$;
CREATE FUNCTION f27_trg_run() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN
  IF TG_OP = 'INSERT' THEN PERFORM f27_reset_approval(NEW.compile_id, NEW.batch_id, NEW.variant);
  ELSIF (OLD.is_valid, OLD.invalid_reason, OLD.note, OLD.variant, OLD.role_declared) IS DISTINCT FROM (NEW.is_valid, NEW.invalid_reason, NEW.note, NEW.variant, NEW.role_declared) THEN
    PERFORM f27_reset_approval(OLD.compile_id, OLD.batch_id, OLD.variant);
    IF NEW.variant IS DISTINCT FROM OLD.variant THEN PERFORM f27_reset_approval(NEW.compile_id, NEW.batch_id, NEW.variant); END IF;
  END IF;
  RETURN NULL;
END $f$;
CREATE TRIGGER f27_run_ai AFTER INSERT ON run FOR EACH ROW EXECUTE FUNCTION f27_trg_run();
CREATE TRIGGER f27_run_au AFTER UPDATE ON run FOR EACH ROW EXECUTE FUNCTION f27_trg_run();
CREATE FUNCTION f27_trg_removal() RETURNS trigger LANGUAGE plpgsql AS $f$
DECLARE r record;
BEGIN
  SELECT compile_id, batch_id, variant INTO r FROM run WHERE run_id = NEW.run_id;
  PERFORM f27_reset_approval(r.compile_id, r.batch_id, r.variant);
  RETURN NULL;
END $f$;
CREATE TRIGGER f27_removal_ai AFTER INSERT ON run_removal FOR EACH ROW EXECUTE FUNCTION f27_trg_removal();
CREATE FUNCTION f27_trg_comparison() RETURNS trigger LANGUAGE plpgsql AS $f$
DECLARE r record;
BEGIN
  SELECT compile_id, batch_id, variant INTO r FROM run WHERE run_id = NEW.test_run_id;
  PERFORM f27_reset_approval(r.compile_id, r.batch_id, r.variant);
  RETURN NULL;
END $f$;
CREATE TRIGGER f27_comparison_ai AFTER INSERT ON comparison FOR EACH ROW EXECUTE FUNCTION f27_trg_comparison();

DO $grants$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='udt_app') THEN
    GRANT SELECT, INSERT ON batch_approval, batch_approval_history TO udt_app;
    GRANT UPDATE (status, status_at) ON batch_approval TO udt_app;   -- tanpa DELETE; riwayat tanpa UPDATE/DELETE
    GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO udt_app;
  END IF;
END
$grants$;
