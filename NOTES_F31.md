# NOTES F31: perbaikan kecil hasil uji independen F30

Basis: F29 (4e91fd7, = staging). Cabang `feat/compile-s1`, lokal saja (tanpa push/deploy, **tanpa migrasi**, Langkah 1-5 dan template Yonathan tidak diubah). Rujukan temuan: `docs/F30_laporan.md` bagian 9.

## Ringkasan per butir

### 1. F30-01 (Sedang): produk 8 titik waktu dan Report
- **Akar masalah (terbukti)**: Report dan Summary resmi memuat paling banyak **7** titik waktu positif; Calculation 9 (termasuk 0). Produk 8 titik (5,10,15,20,30,45,60,90) hanya mendapat Calculation.
- **Koreksi atas teks kartu**: kartu menulis "hanya Calculation dan Summary yang dibuat". Perilaku sebenarnya: **Summary juga dilewati** (batas 7 sama, `runIssue(.., 7)` di `buildSummaryBook`). Peringatan UI dan CATATAN.txt ditulis sesuai perilaku nyata: hanya **Calculation** yang dibuat.
- **(a) UI**: menu **Unduh hasil** menampilkan kotak peringatan di bagian atas SEBELUM pengguna mengunduh: "Report resmi hanya memuat 7 titik waktu. pH 4,5 punya 8 titik, jadi untuk medium itu hanya Calculation yang dibuat. Report dan Summary-nya dilewati dan dicatat di CATATAN.txt ... Data tetap utuh di Compiler dan tetap ada di Calculation." Dihitung per medium dari batch yang akan diunduh (pilihan Batch terpilih / Semua batch) ditambah pembanding aktif. Dasar data: `points` (jumlah titik waktu positif) kini ada di tiap `prof[medium]` pada `/api/products/{id}/dashboard` (bidang baru, bidang lama tetap).
- **(b) CATATAN.txt** (dalam zip) ditulis ulang bahasa analis: judul "CATATAN UNDUHAN ... Data Anda tetap utuh di Compiler", baris per bagian yang dilewati ("8 titik waktu, sedangkan Report dan Summary resmi hanya memuat 7 titik waktu"), dan penutup yang menjelaskan Calculation tetap dibuat (maks 9 titik waktu). Header `x-catatan-ekspor` memakai kalimat yang sama.
- **(c) Opsi teknis memperluas Report ke 8 titik (TIDAK dikerjakan; keputusan tim)**. Hasil pemeriksaan `Master_Report.xlsx` (sheet1.xml):
  - Kolom **N** sudah ada (lebar 6,63, gaya sel sudah ada pada baris 19, 20, 47, 54, 63, 75, 84) dan **rentang grafik template sudah F:N** (0 + 8 titik). Jadi tata letak data dan grafik pada dasarnya sudah menyisakan tempat untuk titik ke-8 (titik 90 menit, di ujung).
  - Yang menghalangi adalah: sel gabung berhenti di M (`E18:M18`, `G48:M48` sampai `G57:M57`, `E60:M60`, `G61:M61`, dan kesimpulan `G53:M53`), judul C2:O2 sudah sampai O (tidak perlu), dan kode `fillReport` yang menetapkan 7 kolom (`colG(k)`, `7 + n - 1`, `runIssue(.., 7)`, `sameMinutes`).
  - Perkiraan kerja: perluas sel gabung ke N, ubah `maxT` Report dari 7 ke 8 untuk Report saja, kolom N diisi seperti M (titik 8), perluas rumus SUM/AVERAGE (akhir rentang `end` sudah dinamis), uji render LibreOffice dan Excel. **Perkiraan 4 sampai 6 jam** (tidak termasuk uji di Excel asli oleh tim).
  - Risiko: (1) mengubah sel gabung = mengubah struktur template resmi Yonathan, perlu persetujuan; (2) kolom N lebih sempit dari M (6,63 vs 7,0), angka tiga digit bisa terpotong/"####"; (3) cetak: lebar halaman Report diukur untuk sampai O, perlu cek skala; (4) Summary punya batas 7 sendiri dan tata letak lain, perluasannya pekerjaan terpisah; (5) produk 9 titik tetap tak muat, jadi ini bukan solusi umum. Rekomendasi: bila tim setuju, kerjakan sebagai kartu terpisah setelah Yonathan menyetujui kolom N dibuat satu perangkat dengan M.

### 2. F30-02: kalimat kontrak + peringatan pembanding
- **Kontrak** (`docs/KONTRAK_API_COMPILER.md`, aturan integritas approval): pemicu "ditambah perbandingan" dipersempit menjadi "ditambah baris `comparison` (jalur Studio/impor)"; ditambah paragraf **Pembanding yang diketik (F31)**: menambah run pembanding lewat Compiler (matriks f2 dihitung, tanpa baris `comparison`) TIDAK mereset approval; f2 baru muncul pada batch yang sudah terverifikasi/disetujui. Pemicu basis data tidak diubah.
- **UI**: dialog **Konfirmasi simpan** untuk jenis data *Produk pembanding* menampilkan, bila ada batch uji berstatus Terverifikasi/Disetujui, satu baris per batch: "Batch X sudah diverifikasi/disetujui; angka f2 baru muncul setelah pembanding ini ditambahkan. Batalkan status bila perlu diverifikasi ulang." (status approval dimuat segar sebelum dialog dibuka). Tidak tampil untuk data uji. Keterangan di dialog **Kelola** approval ditambah: "Menambah produk pembanding yang diketik tidak mengubah status; periksa f2 barunya dan batalkan status bila perlu diverifikasi ulang."
- Catatan: tidak ada dialog "tambah pembanding" tersendiri; satu-satunya jalur adalah formulir Tambah data (Jenis data = Produk pembanding) lalu dialog Konfirmasi simpan.

### 3. F30-04: spasi di tengah angka pada tempelan
- `compiler/paste.js`: sel dengan spasi/NBSP di antara angka ("1 7", "1\u00a0234") bukan angka lagi; dihitung sebagai peringatan tersendiri: "N sel punya spasi di tengah angka ...; tetap ditaruh di tabel dan ditandai, tidak ikut hitungan sampai spasinya dihapus." Sel tetap ditaruh apa adanya. `compiler/app.js` (`numOf` isian): sel itu ditandai kuning dan diabaikan (tidak diam-diam 17), sama seperti sel non-angka lain. "17%" tetap tidak dihitung sebagai berspasi (diterima oleh parser tempel; di tabel isian "%" tetap ditandai seperti sebelumnya).
- **Batas**: tempelan yang dipisah **spasi** (bukan tab) sudah dipecah per spasi menjadi kolom berbeda sebelum dicek, jadi "1 7" di mode itu terbaca dua kolom (jumlah kolom tak cocok, ditolak dengan pesan jelas). Excel menyalin dengan tab, jadi jalur normal tercakup.

### 4. F30-05: tinggi baris kesimpulan Report
- Baris 53 (G53:M53) dinaikkan dari 22,5 pt menjadi **36 pt** (`customHeight`) bila teks dua baris atau panjang; satu baris ("Similar", "Not Similar") tetap 22,5. Hanya atribut tinggi baris; sel gabung, lebar kolom, dan struktur tidak berubah. Bukti render LibreOffice 26.8.3: `evidence/f31/excel/report_very_rapid.png` (kesimpulan dua baris terbaca utuh; sebelum perbaikan: `evidence/f30/ekspor/render/`). Tidak diverifikasi di Excel asli.

### 5. F30-03: `/api/health`
- Tanpa sesi: `{ok, env, schema_version, request_id}` (tanpa `version`). Pembaca, formdev, andev, cookie rusak: sama. **Admin yang masuk** melihat tambahan `version` (hash commit). Perubahan di `server/app.js` (satu blok). Catatan: `request_id` tetap ada (nilai acak per permintaan, bukan rahasia; tidak dihapus agar jejak galat sama).
- Tes yang membaca `version`: tidak ada yang membaca; `tests/04` IQ-27 diperbarui (menegaskan tanpa `version`), tes baru A1 di `tests/43`. Skrip INDRA yang membaca `version` tanpa login akan berhenti menemukannya: lihat langkah deploy.

## Pengujian
Berkas baru: `tests/43_f31_server.test.js` (5 uji: health per peran, produk 8 titik, produk 7 titik utuh, tinggi baris G53, kontrak) dan `tests/44_f31_ui_browser.test.js` (3 uji di Chrome agen: peringatan 8 titik, peringatan approval pembanding, tempel berspasi). Hasil seluruh berkas: lihat bagian "Hasil" di bawah. Bukti: `evidence/f31/` (`npm_test_per_berkas.txt`, `uji/*.png` tangkapan layar, `excel/` render Report).
Klaster uji sendiri: Docker `udt-f31-pg` (port 54343), satu berkas per proses (`scripts/f31_testall.sh`).

## Langkah deploy untuk INDRA
1. Tanpa migrasi (versi skema tetap 11). Tidak ada env baru.
2. `node scripts/build_public.mjs` (tidak ada berkas gated baru; berkas lama berubah: `compiler/app.js`, `compiler/paste.js`, `compiler/compiler-f29.css`).
3. Cek deploy tanpa login: `GET /api/health` kini tidak memuat `version`. Untuk memeriksa hash commit: login sebagai **admin** lalu `GET /api/health` (ada `version`), atau lihat commit di dashboard Vercel.
4. Uji cepat setelah deploy: (a) buka produk berdata 8 titik, menu Unduh hasil menampilkan peringatan kuning, unduh Calculation & Report menghasilkan zip dengan CATATAN.txt bahasa analis; (b) produk 7 titik tanpa peringatan; (c) dialog simpan pembanding pada produk dengan batch terverifikasi menampilkan peringatan; (d) tempel angka berspasi di sel menandai sel dan memberi perhatian.

## Hotspot
`compiler/app.js` (+~25 baris lagi, satu IIFE): tetap disarankan dipecah sebelum fitur berikutnya.

## Hasil
**42 berkas, 340 uji, 340 lulus, 0 gagal, 0 dilewati** (`evidence/f31/npm_test_per_berkas.txt`; 8 uji baru: tests/43 dan tests/44; 332 sebelumnya tetap lulus; tests/04 IQ-27 diperbarui). Cara menjalankan: klaster `udt-f31-pg` (54343), `bash scripts/f31_testall.sh`.
