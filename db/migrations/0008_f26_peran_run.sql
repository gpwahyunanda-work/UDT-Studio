-- F26: peran run dicatat eksplisit. Hanya EXPAND (kolom baru boleh NULL, tanpa isi ulang, tanpa penghapusan).
-- Sebab: run tanpa perbandingan dibaca sebagai 'pembanding' (CASE ... ELSE 'reference'), sehingga produk uji yang disimpan tanpa pembanding
-- tampil sebagai 'Pembanding aktif' di dashboard (pertanyaan Bu Hanifa). NULL = data lama: perilaku lama dipertahankan.
SET LOCAL lock_timeout = '5s';
ALTER TABLE run ADD COLUMN role_declared text CHECK (role_declared IN ('uji','pembanding'));
DO $grants$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='udt_app') THEN
    GRANT UPDATE (role_declared) ON run TO udt_app;   -- Kelola > Ubah > Peran (memperbaiki data lama)
  END IF;
END
$grants$;
