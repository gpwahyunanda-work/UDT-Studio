-- F27: pisah peran 'penulis' menjadi 'andev' (Studio + Compiler + approval) dan 'formdev' (hanya Compiler). Hanya EXPAND:
-- CHECK peran diperluas (nilai 'penulis' tetap sah agar migrasi mundur dan akun lama tidak patah); UPDATE hanya dua akun bersama.
SET LOCAL lock_timeout = '5s';
DO $c$
DECLARE n text;
BEGIN
  FOR n IN SELECT conname FROM pg_constraint WHERE conrelid='app_user'::regclass AND contype='c' AND pg_get_constraintdef(oid) ILIKE '%role%' AND pg_get_constraintdef(oid) ILIKE '%pembaca%' LOOP
    EXECUTE format('ALTER TABLE app_user DROP CONSTRAINT %I', n);
  END LOOP;
END
$c$;
ALTER TABLE app_user ADD CONSTRAINT app_user_role_check CHECK (role IN ('admin','andev','formdev','penulis','pembaca'));
UPDATE app_user SET role='formdev' WHERE NOT is_system AND role='penulis' AND lower(display_name)='formdev';
UPDATE app_user SET role='andev'   WHERE NOT is_system AND role='penulis' AND lower(display_name)='andev';
