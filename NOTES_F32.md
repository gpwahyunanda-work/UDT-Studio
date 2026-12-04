# NOTES F32 — kolom sempit '####' di Summary (Excel asli)

Basis: F31 (039222b), cabang feat/compile-s1. Lokal saja: tanpa push/deploy/migrasi.

## Akar masalah
Template Master_Summary.xlsx memberi kolom N..T (`(Rt-Tt)^2`, blok "Calculation of similarity factor") lebar 3,88 (Excel membacanya 3,27). Sel berformat General dengan nilai >= 1000 (mis. 1421 atau 11999) tidak muat dan tampil `####` di Excel asli. LibreOffice menyusutkan angka sehingga tidak terlihat.

## Perbaikan
- `server/lib/xlsxTemplate.js`: `Sheet.widenCols(Map kolom->lebar minimum)`: hanya menaikkan lebar, memecah rentang `<col>` per kolom yang berubah, atribut lain (customWidth) dipertahankan.
- `server/exportTemplates.js`: `widthNeeds(sheet, c1, c2)` (digit bulat + tanda + 3 bila desimal + 1,5) dan pemanggilan di akhir `buildSummaryBook` setelah hitung ulang: N..T diseragamkan ke lebar terbesar yang diperlukan (hasil nyata 8,5, bukan 3,88). Hanya lebar kolom N..T yang berubah; template Yonathan lain tidak disentuh.
- Jangkar: semua grafik/gambar Summary adalah `oneCellAnchor` (mulai di kolom L, indeks 11, ukuran mutlak EMU), jadi melebarkan N..T tidak menggeser atau merenggangkan grafik (diuji: tidak ada `twoCellAnchor`; lebar kolom B dan L tetap 34 dan 36,5).

## Tes
`tests/45_f32_summary_lebar.test.js` (3 uji): widthNeeds; widenCols; ekspor Summary Empagliflozin 25 mg nyata: 1153 sel angka dipindai (10 bernilai >= 1000), tiap sel angka (kecuali kolom A = tanggal) punya lebar kolom >= digit bulat + tanda + 1, `<cols>` tidak kosong, B/L tetap, tanpa twoCellAnchor.
Seluruh suite per berkas: **43 berkas, 343 uji, 343 lulus, 0 gagal** (`evidence/f32/npm_test_per_berkas.txt`).
Pelajaran: versi pertama perbaikan sempat menulis `<cols></cols>` kosong (regex rusak); tes pertama tetap hijau karena kolom tanpa catatan dianggap lebar bawaan 12,63. Excel asli menolak membuka berkas itu ("Unable to get the Open property"), sehingga pemeriksaan COM menangkapnya. Tes sekarang menegaskan `<cols>` tidak kosong dan lebar B/L tetap.

## Excel asli (COM, Excel 16, instans tersembunyi; Excel pengguna tidak disentuh)
Berkas dibuat dari server uji lokal (`scripts/f32_gen_exports.mjs`, klaster udt-f31-pg) untuk 3 produk dari fixture: Zemyc 150 mg, Empagliflozin 25 mg, Vastrol 20 mg; 25 berkas per kali (3 Summary + 22 Calculation/Report).

| | Zemyc | Empagliflozin 25 mg | Vastrol | total sel #### |
|---|---|---|---|---|
| SEBELUM (kode F31) | 37 | 2 | 10 | 49 |
| SESUDAH (F32) | 0 | 0 | 0 | **0** |

Angka sebelum sama persis dengan temuan INDRA di staging (37/2/10; contoh Release!N37 dan N129, pH 1,2 (1)!N198), jadi reproduksi lokal valid. Sesudah: 25/25 berkas terbuka (excel_cek ok=true), 291 grafik. Bukti: `evidence/f32/hash_sebelum.jsonl`, `hash_sesudah.jsonl`, `cek_sesudah.jsonl`, berkas ekspor di `export_sebelum/` dan `export_sesudah/`.
Catatan alat: `excel_hash.ps1` diam-diam melaporkan 0 bila `Workbooks.Open` gagal (memakai $wb lama); selalu cocokkan dengan `excel_cek.ps1` (ok=true semua).
Temuan sampingan (bukan F32, perilaku template lama): 5 sel `#DIV/0!` pada Zemyc pH 4,5 batch F0062G26A (Calculation D71, Report G27/G99, Summary E132/E151): rata-rata titik waktu pertama = 0 sehingga %RSD = SIMPANGAN/0. Datanya memang 0% terlarut; staging INDRA melaporkan 0 sel galat, jadi mungkin data staging berbeda. Usul: bungkus `IFERROR(...;"")` pada rumus RSD hanya bila Yonathan setuju.

## (4) Label sumbu X grafik Report (pengamatan, desain tidak diubah)
Diukur lewat COM pada Report Zemyc Release: grafik 621,75 x 221,25 pt, jenis garis dengan sumbu kategori (`catAx`, kategori Report!F19:M19 = 8 label), font label 10 pt, rotasi 0, TickLabelSpacing 1 (semua label dipaksa tampil). Render Excel (`evidence/f32/excel/report_grafik_sumbu_x.png`) memperlihatkan label menit 10/15, 20/30 dan 30/45/60 berdempetan; sumbu kategori berjarak sama padahal selang menit tidak sama. Penyebab dugaan: banyak label 2 digit di tinggi grafik pendek dengan judul sumbu yang ditata manual (manualLayout) + font 10 pt tetap. Kandidat perbaikan bila Yonathan setuju (tidak dikerjakan): font sumbu 8 pt, atau sumbu X jenis scatter (jarak proporsional menit). Juga tercatat: `c:catAx` memuat `c:max 62` / `c:min 0` yang tidak berlaku untuk sumbu kategori (diabaikan Excel).

## Deploy
Tanpa migrasi, tanpa env baru; `build_public` bila ingin; berkas yang berubah hanya server/lib/xlsxTemplate.js, server/exportTemplates.js, tes baru, skrip f32.
