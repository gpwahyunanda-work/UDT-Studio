-- Mundur untuk 0011 (uji pada salinan; BUKAN dijalankan oleh pelari migrasi). Hanya penanda sembunyi yang hilang: produk yang sedang disembunyikan tampil lagi; data utuh.
DO $r$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='udt_app') THEN
    REVOKE UPDATE (deleted_at) ON compile FROM udt_app;
  END IF;
END
$r$;
DROP INDEX IF EXISTS compile_deleted_idx;
ALTER TABLE compile DROP COLUMN IF EXISTS deleted_at;
DELETE FROM schema_migration WHERE version = 11;
