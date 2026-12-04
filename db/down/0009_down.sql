-- Mundur untuk 0009 (uji pada salinan; BUKAN dijalankan oleh pelari migrasi). andev dan formdev kembali 'penulis'.
UPDATE app_user SET role='penulis' WHERE role IN ('andev','formdev');
ALTER TABLE app_user DROP CONSTRAINT IF EXISTS app_user_role_check;
ALTER TABLE app_user ADD CONSTRAINT app_user_role_check CHECK (role IN ('admin','penulis','pembaca'));
DELETE FROM schema_migration WHERE version = 9;
