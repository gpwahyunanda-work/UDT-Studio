# NOTES F27: peran Andev/Formdev, hak halaman, status approval per batch

Basis: F26 (3fff030, schema_version 8). Cabang `feat/compile-s1`, lokal saja (tanpa push/deploy). Langkah 1-5 Studio tidak diubah.

## Nomor migrasi (koreksi dari kartu)
F26 sudah memakai 0008, jadi: **0009** = peran (`db/migrations/0009_f27_peran.sql`, mundur `db/down/0009_down.sql`) dan **0010** = approval (`0010_f27_approval.sql`, mundur `db/down/0010_down.sql`). Keduanya hanya menambah; mundur diuji pada salinan (tests/37).

## Yang berubah
1. **Peran.** `pembaca < formdev < andev < admin` (`server/authz.js`, satu tabel kebenaran, dipakai server + tes + KONTRAK_API_COMPILER.md). Formdev: hanya Compiler (tambah produk, pratinjau/simpan run, impor sheet, ubah/hapus/pulihkan, jejak). Andev: formdev + Studio + `/api/ingest/*` + `POST /api/compiles` + approval. Admin: semua + Architecture + Record tulis + Pengguna + batalkan approval. Peran lama `penulis` tetap sah di CHECK (untuk mundur) dan diperlakukan seperti formdev (hak paling kecil); tidak bisa dipilih lagi lewat API/skrip.
2. **0009** memperluas CHECK peran dan meng-UPDATE hanya dua akun bersama (cocok pada `display_name` Formdev/Andev, bukan sistem, peran masih `penulis`); akun lain tidak disentuh. `scripts/user_admin.mjs seed-env` kini menetapkan Formdev=formdev, Andev=andev.
3. **Hak halaman** (server menolak; menu disembunyikan): `/studio`, `/studio-app` = andev+admin (formdev dan pembaca 403 halaman "Tidak diizinkan"); `/architecture*` (halaman, berkas diagram, erd-relasi) = admin saja; Record: baca semua peran, tulis (`POST/PATCH /api/record/...`) admin saja (Record UI: `can_write` hanya admin); Pengguna admin saja (tidak berubah). `/vendor`, `/studio-ext` tidak diubah.
4. **Approval.** Kolom "Status Approval" di kanan "Aksi" (dashboard + cetak, lencana tampil, tombol Kelola tidak ikut cetak). Dialog Kelola (andev; admin hanya opsi Batalkan): tindakan, nama pejabat wajib diketik, catatan (wajib saat batal), riwayat lengkap. Formdev/pembaca: lencana + catatan terakhir saja. Setujui hanya dari Terverifikasi; Batalkan mengembalikan ke Belum diverifikasi. API: `GET/POST /api/products/{id}/approvals`, `GET .../approvals/history`.
5. **Reset otomatis (di basis data, pemicu 0010):** ubah kolom data run (is_valid, alasan, catatan, varian, peran), hapus, pulihkan, ditimpa, run baru pada batch itu, atau perbandingan baru, SESUDAH verifikasi/approval -> `belum` + riwayat `reset_otomatis` catatan `data berubah` (tanpa pejabat/akun). Ubah varian mereset kunci lama dan baru. Di basis data supaya semua jalur tulis (Compiler, Studio/ingest, Record) tercakup. Perubahan tanpa nilai baru tidak mereset.
6. **Hak basis data:** `batch_approval` SELECT/INSERT + UPDATE(status, status_at); `batch_approval_history` SELECT/INSERT saja dan append-only juga untuk pemilik (pemicu). Tanpa DELETE.
7. Tabel approval masuk daftar putih Record (baca saja). `architecture/ERD_relasi.md|csv` diperbarui (25 tabel, 36 FK). **Gambar `architecture/erd.html` BELUM diperbarui** (file hasil alat gambar, 940 KB); tabel teks adalah sumber kebenaran dan sudah menyatakannya. Perlu regenerasi gambar oleh alat penghasilnya.

## KETERBATASAN (wajib dibaca)
- **Kewenangan pejabat tidak dapat dibuktikan.** Akun Andev dipakai bersama, jadi sistem tidak tahu apakah yang menekan "Verifikasi" benar AD Lead Scientist atau yang menekan "Setujui" benar AD Manager. Yang tercatat: nama yang DIKETIK + jabatan (tetap per tindakan) + akun penindak + waktu server + catatan. Dialog menyatakan "dicatat atas nama yang diketik". Untuk bukti kewenangan sebenarnya perlu akun per orang/tanda tangan elektronik (di luar F27). Cocok dengan keputusan INDRA (Agent Log P-7).
- Admin boleh membatalkan tetapi tidak memverifikasi/menyetujui.
- Approval tidak ikut di ekspor Report/Summary (sesuai kartu); hanya dashboard + cetak.
- Riwayat suatu batch yang semua run-nya sedang dihapus tetap terbaca lewat API, tetapi POST tindakan baru butuh minimal satu run terlihat (404 bila tidak).
- Menjadikan Studio andev/admin saja juga menutup Studio untuk **pembaca** (sebelumnya terbuka tetapi tombol kirim tersembunyi). Ikuti "Otorisasi Studio hanya AnDev"; bila pembaca perlu Studio, ubah `STUDIO_ROLES` di authz.js.
- `POST /api/compiles` langsung (jalur Studio/alat lama) = andev; Compiler memakai `POST /api/products` (formdev boleh). Dua jalur membuat produk dengan logika sama.
- Lebar kartu matriks di layar >= 1600 px dinaikkan (584-620 -> 724-780 px) agar kolom approval muat; di bawah itu matriks sudah satu kolom penuh. Tes 14/20/23 disesuaikan (kolom +1).

## Langkah deploy untuk INDRA
`node db/migrate.mjs` (0009 lalu 0010) lalu restart. Setelah itu akun Formdev/Andev otomatis berperan formdev/andev; masuk dan kata sandi tidak berubah. Cek: `SELECT display_name, role FROM app_user WHERE NOT is_system;`. Berkas baru: `server/approvals.js`. Mundur: jalankan `db/down/0010_down.sql` lalu `0009_down.sql` (data run utuh; data approval hilang) dan pasang kode F26.

## Catatan pengujian
- Basis uji: wadah bersama `udt-f4-pg` (54339) dipakai bersamaan oleh pekerja lain dan peran `udt_app` (global di klaster) bisa di-reset di tengah uji (galat "password authentication failed for user udt_app" acak, juga di tests/17 pada basis F26). Untuk F27 dipakai klaster sendiri `udt-f27-pg` (port 54340, `UDT_TEST_PG=postgres://udt_owner:...@127.0.0.1:54340/postgres`). Disarankan INDRA menjalankan lari akhir tanpa uji lain berbarengan.
- Tes baru: `tests/37_f27_peran_approval` (matriks peran, hak halaman/menu, rate limit, approval lengkap + reset otomatis + riwayat + tanpa kolom terlarang, hak DB, migrasi mundur/maju + 3 akun bersama tetap masuk + akun lain tidak disentuh), `tests/38_f27_ui_browser` (CDP 9222: kolom, dialog, menu per peran, 403 Studio, cetak).
- Tes lama diperbarui (bukan dilewati): 03 (versi 10, 25 tabel; sebuah `assert` yang tak sengaja ter-komentar oleh F26 dipulihkan), 04 (versi 10, peran andev), 10, 17 (matriks 4 peran + dokumen 5 kolom), 19 (peran seed, jalur andev-saja), 20, 21 (25 tabel, tulis Record admin), 23 (kolom +1). Helper `loggedIn` = andev, `formdevLoggedIn` baru.
- hotspot: compiler/app.js (satu IIFE ~1000+ baris, tambah ~70 baris approval), server/app.js.

## Hasil uji akhir
Per berkas (satu berkas per waktu, klaster uji `udt-f27-pg`, `UDT_TEST_DOCKER=udt-f27-pg` untuk tests/11): **36 berkas, 302 uji, 302 lulus, 0 gagal, 0 dilewati** (`evidence/f27/npm_test_per_berkas.txt`). Tes tests/23 dan tests/36/38 memakai Chrome agen (CDP 9222). Bukti tangkapan layar: `evidence/f27/*.png` (kolom approval, dialog awal/terverifikasi/disetujui+riwayat, reset otomatis, menu per peran, 403 Studio untuk formdev, cetak).
Wadah `udt-f27-pg` sengaja dibiarkan hidup (hanya untuk uji; hapus dengan `docker rm -f udt-f27-pg`).
