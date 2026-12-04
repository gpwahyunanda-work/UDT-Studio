-- Mundur untuk 0008 (uji pada salinan; BUKAN dijalankan oleh pelari migrasi). Data lain utuh; hanya penanda peran yang hilang (dashboard kembali ke aturan lama).
DO $r$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='udt_app') THEN
    REVOKE UPDATE (role_declared) ON run FROM udt_app;
  END IF;
END
$r$;
ALTER TABLE run DROP COLUMN IF EXISTS role_declared;
DELETE FROM schema_migration WHERE version = 8;
