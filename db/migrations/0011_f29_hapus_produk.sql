-- F29: hapus LUNAK satu produk (compile). Hanya EXPAND: satu kolom baru boleh NULL (NULL = produk tampil). Tanpa isi ulang, tanpa DELETE.
-- Siapa/kapan/alasan/jumlah run dicatat di audit_event + audit_change (action compile_delete / compile_restore); peran aplikasi hanya boleh mengubah kolom ini.
SET LOCAL lock_timeout = '5s';
ALTER TABLE compile ADD COLUMN deleted_at timestamptz;
CREATE INDEX compile_deleted_idx ON compile (deleted_at) WHERE deleted_at IS NOT NULL;
DO $grants$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='udt_app') THEN
    GRANT UPDATE (deleted_at) ON compile TO udt_app;   -- sembunyikan/pulihkan produk; baris dan seluruh run tetap tersimpan
  END IF;
END
$grants$;
