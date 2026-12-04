# NOTES F26: Compiler, input data (tempel Excel, identitas, impor, pembanding, produk baru tanpa Studio)

Sumber: tab "CATATAN DARI TIM FORMDEV" (Hanifa, Au) + kartu F25 (butir A-G; F26 menggantikan F25). Dikerjakan lokal di `feat/compile-s1` (basis `1429c7f`), **tanpa push, tanpa deploy**. Satu migrasi baru (0008, hanya menambah, ada skrip mundur yang diuji pada salinan).

## Ringkasan per butir

| Butir | Status | Inti |
|---|---|---|
| A Tempel Excel | selesai | `compiler/paste.js` (murni, diuji). Grid = persis baris tempelan, kolom mengikuti baris menit, tanpa geser, tanpa tumpah. Jumlah kolom tidak sama: tabel TIDAK diubah, alasan ditulis. Keterangan "3 vessel x 8 titik waktu terbaca (...), 24 sel terisi". |
| B Combobox identitas | selesai | Volume medium, Alat dan kecepatan, Metode analisis: pilih dari daftar ATAU ketik bebas; keyboard penuh. Nilai ketikan disimpan ke teks medium dan tercatat di jejak. |
| C Nama analis | selesai | Kuning hanya bila salah, alasan tertulis ("belum diisi", "terlalu pendek", ...); bantuan "Ketik nama analis yang menguji sampel ini ... bukan akun masuk". |
| D Impor | selesai (Calculation); Report/Summary = usulan | Deteksi jenis berkas, pesan bahasa analis, petunjuk berkas yang diterima. Impor langsung dari berkas Calculation hasil Studio ke produk yang dipilih. |
| E Desimal | selesai | Rata-rata/Min/Maks/RSD tampil tanpa desimal (format sel Master_Report.xlsx = `0`); hitungan penuh. |
| F Pembanding + produk baru | selesai | "Jenis data: Produk uji / Produk pembanding" + merek; tersimpan sebagai peran pembanding; produk baru langsung bisa diisi uji, pembanding, metode tanpa Studio. |
| G Label "pembanding aktif" | **bug ditemukan dan diperbaiki** | Lihat di bawah. |

## A. Penguraian tempelan (compiler/paste.js)

Akar masalah lama: baris judul `Vessel<TAB>Minutes` bukan baris menit, jadi baris menit sungguhan (kosong, 5, 10, ..., 90) ikut dibaca sebagai data vessel; baris tempelan lama juga dicampur dengan isi tabel sebelumnya (vessel 4-6 lama ikut tampil, hasil tempelan sebelumnya).
Aturan baru:
1. Baris awal tanpa angka = judul, dilewati.
2. Baris menit = baris dengan sel pertama kosong/teks lalu angka (>= 2), atau semua angka bila ada baris judul di atasnya / tanda menit (`5'`, `10 menit`).
3. Nomor vessel di kolom pertama dikenali (`1`, `Vessel 1`); tanpa nomor, vessel urut dari 1.
4. Kolom 0 menit boleh ikut (tidak dipakai; nilai bukan 0 diberi peringatan).
5. Tanpa baris menit: jumlah kolom harus sama dengan titik waktu tabel (dengan atau tanpa kolom 0); selain itu ditolak, tidak menebak.
6. Baris vessel yang punya kolom LEBIH banyak dari baris menit = ditolak ("vessel 2 punya 9 nilai, baris menit hanya 8 kolom"). Kurang = sel kosong + peringatan.
7. Titik waktu tabel diganti sesuai baris menit; isi tabel diganti persis sesuai tempelan (tidak ada sisa vessel lama).
8. Koma/titik desimal, TAB atau spasi, CRLF, baris kosong, `%` di ujung angka.
Tes: `tests/33` (6 uji, variasi lengkap) + `tests/36` UI nyata (tempelan Bu Hanifa persis, grid terbaca, tangkapan layar).

## B. Combobox identitas

Penyebab "tidak bisa diketik": ketiga kolom adalah `<input readonly>` yang hanya diisi turunan medium. Sekarang combobox ARIA (`role=combobox`, listbox): ArrowDown/Up membuka dan memilih, Enter memilih, Escape menutup, Tab menutup, klik tombol panah. Daftar = nilai yang sudah ada pada semua produk (server: `options` pada `GET /api/products/:id`, urut paling sering). Bug yang ditemukan oleh uji keyboard: daftar terbuka lagi setelah Enter (sudah diperbaiki).
Penyimpanan: nilai ketikan dikirim sebagai `meta` pada pratinjau dan simpan. Medium BARU memakai nilai ketikan; medium yang SUDAH ADA diperbarui hanya pada bagian yang berbeda (UPDATE kolom deskriptif; hak sudah ada sejak migrasi 0007) dan dicatat di jejak (`audit_event` aksi `medium_update`, nilai lama/baru per kolom). Kosong = tidak diubah. "Alat dan kecepatan" dipisah pada titik tengah pertama (`Apparatus 2 · 50 rpm` = alat + rpm).

## C. Nama analis
Kuning statis (gaya inline) dihapus. Kuning hanya muncul saat nama tidak valid dan disertai kalimat penyebab; di bawah kolom selalu ada keterangan. Pemeriksaan otomatis memuat kalimat yang sama.

## D. Impor (deteksi jenis + impor Calculation)
Penyebab pesan membingungkan: berkas laporan UDT tidak punya tab "Release/pH/Air" sehingga pembaca sheet lama tidak menemukan run, dan nama berkas tidak berpola "Development of ...".
`server/import/udtReport.js`: `classifyUpload(tabs, fileName)` memberi jenis `sheet_lama` | `udt_calculation` | `udt_report` | `udt_summary` | `tidak_dikenal`.
- Report/Summary ditolak dengan "Berkas ... tampak seperti laporan UDT (tab Report), bukan sheet 'Development of ...'", alasan (Report hanya tujuh titik, ringkasan), dan petunjuk berkas yang diterima + contoh nama.
- Berkas lain tak dikenal: pesan "tidak dikenali" + petunjuk (bila pembaca lama tetap menemukan run, jalur lama dipakai; tidak ada regresi).
- **Calculation (Master Calculation hasil Studio) diimpor langsung** ke produk yang dipilih di kolom Produk. Peta sel (REFERENSI_PEMETAAN_SEL_UDT_STUDIO.md bagian 1): E3 produk, E4 batch, E6 deskripsi medium (kode medium dari "pH x,y" / Release / Air), E7 aparatus, E9 Reference/Test Product (peran), E10 analis (masuk catatan run), E11 tanggal, M15 volume media, D21:L21 menit, **D55:L66 % terlarut terkoreksi (nilai terhitung yang tersimpan di berkas; tidak ada rumus baru)**. Pembanding x uji dalam satu berkas dipasangkan; f2 dihitung ulang server (Langkah 4, `verifyStudioComparisons`) seperti kiriman Studio. Periksa dulu (tanpa simpan) lalu Impor; sudah ada = dilewati (`sama_persis`); identitas sama tetapi data beda = disimpan sebagai run ulang (tidak menimpa).
- Pembuktian: gelang tertutup (`tests/35`): ekspor F24 (Master Calculation terisi) -> diunggah ke produk lain -> nilai per vessel, tanggal, peran, dan f2 sama dengan sumber (toleransi 1e-6); impor ulang tidak menggandakan; berkas tanpa hasil rumus -> "belum terhitung" per tab.
- **Batas yang jujur**: belum ada contoh berkas Calculation asli keluaran Studio (hanya template kosong dan hasil ekspor F24), jadi pembacaan sel E3..E12 mengikuti peta sel, tetapi format teks tanggal E11 hanya diuji untuk beberapa pola (ISO, "4 Dec 2026", "04 December 2026", "December 4, 2026", dd/mm/yyyy); bila tidak terbaca, run disimpan tanpa tanggal dengan catatan. Mohon satu berkas Studio asli untuk dicoba tim sebelum dipakai massal.
- **Usulan (tidak dikerjakan, supaya tidak setengah jadi)**: impor dari tab Report saja (G63:M74 referensi, G84:M95 uji, 7 titik, 2 desimal; peta ada) kira-kira 3 jam + tes; Summary (blok 23 baris) kira-kira 3 jam. Keduanya kehilangan presisi dan titik waktu > 7; saran tim: tetap unggah Calculation.

## E. Aturan presisi (S-3)
Data disimpan mentah; tampilan mengikuti presisi cetak Report. Sel Master_Report.xlsx (baris Average/Min/Max/%RSD, baris 75-78 dan 96-99) berformat `0`: **tanpa desimal**, dibulatkan setengah menjauhi nol seperti Excel. Pada Compiler: baris Rata-rata, Min, Maks, RSD (pratinjau dan tabel) tampil tanpa desimal; arahkan kursor = nilai penuh (`title`, 4 desimal). Perhitungan (f2 Langkah 4, batas RSD, pemeriksaan otomatis) memakai angka penuh dan teks pemeriksaan tetap 1 desimal. Master Calculation memakai `0.0` untuk SD dan %RSD, tetapi acuan butir ini = Master Report. Catatan: bila tim ingin RSD 1 desimal agar mudah dibandingkan dengan batas 10%, cukup ubah satu fungsi `fmtR` di `compiler/app.js`.
Teks lama "Batas RSD: 20% untuk titik <= 10 menit" (dari mockup tim, dikunci `tests/14`) tidak sama dengan aturan Studio (20% hanya titik pertama); tidak diubah, mohon keputusan tim.

## F. Pembanding dan produk baru tanpa Studio
- UI: fieldset "Jenis data" (Produk uji / Produk pembanding) di Identitas run, berlaku untuk Isi manual dan Tempel dari Excel (satu formulir). Pembanding: merek wajib (2-100 karakter), kolom Pembanding dimatikan, simpan tersedia setelah merek diisi, pratinjau menjelaskan perannya. Satu kalimat Studio vs Compiler ada di UI (di Jenis data, di dialog Produk baru).
- Server: `kind` + `brand` pada pratinjau/simpan. Pembanding disimpan sebagai run `role: reference` lewat `commitPackage` yang sama dengan Studio (peran tercatat `pembanding`, merek di `batch.brand_name`). Nomor batch satu peran: batch uji tidak boleh dipakai sebagai pembanding dan sebaliknya; pembanding yang sama boleh ditambah untuk medium lain.
- f2: pembanding yang diketik langsung menjadi acuan f2 resmi Langkah 4 di dashboard (sel matriks dihitung dari pembanding aktif; tidak butuh baris `comparison` tersimpan) dan di pratinjau run uji berikutnya.
- Produk baru ("+ Produk baru"): bisa langsung isi pembanding, uji, dan identitas medium tanpa unggah ke Studio (diuji di `tests/34` F1/F2/B1 dan `tests/36` UI-F).

## G. "Pembanding aktif" vs "produk uji": BUG DITEMUKAN
Pertanyaan Bu Hanifa: produk/formula yang dimaksudkan sebagai sampel masuk ke "pembanding aktif". Penyebab (kode lama, `server/compileData.js`): peran run dihitung `CASE WHEN ada perbandingan sebagai uji THEN 'uji' ELSE 'reference'`. Run yang disimpan lewat Tambah data run TANPA pembanding (seperti sampel Microlaxtab, "belum ada pembanding") tidak punya baris perbandingan, jadi dibaca sebagai **reference** dan tampil sebagai "Pembanding aktif" di dashboard.
Perbaikan:
1. Migrasi `0008_f26_peran_run.sql`: kolom `run.role_declared` (`uji`/`pembanding`, boleh NULL). Hanya menambah. Mundur: `db/down/0008_down.sql` (diuji pada salinan: data run utuh, kolom hilang, `schema_migration` versi 8 dihapus).
2. Peran tercatat saat run dibuat (Compiler: sesuai Jenis data; Studio dan impor sheet: dari peran paket). Pembaca peran menghormati `uji` yang tercatat. NULL (data lama) = perilaku lama (tanpa perbandingan tetap dibaca pembanding), supaya data produksi tidak berubah diam-diam.
3. Koreksi data lama dari UI: Kelola > Ubah > "Peran data" (hanya untuk run tanpa perbandingan tersimpan; run yang sudah jadi uji/pembanding lewat perbandingan ditolak dengan alasan). Tercatat di jejak (`role`).
**Untuk INDRA (data produksi)**: sebelum/sesudah migrasi, dengan hak baca saja, cari run yang mungkin keliru tampil sebagai pembanding:
```sql
SELECT c.product_name, c.strength, b.batch_no, m.code, r.run_id, r.source
FROM run r JOIN compile c USING (compile_id) JOIN batch b USING (batch_id) JOIN medium m USING (medium_id)
WHERE r.role_declared IS NULL
  AND NOT EXISTS (SELECT 1 FROM comparison x WHERE x.test_run_id=r.run_id OR x.ref_run_id=r.run_id)
ORDER BY 1,2,3;
```
Hasilnya perlu dinilai manusia (batch referensi sungguhan juga muncul); koreksi satu per satu lewat Kelola > Ubah > Peran. Tidak ada koreksi massal otomatis.

## Migrasi dan pemasangan (untuk INDRA)
- `node db/migrate.mjs` memasang 0008 (hanya `ALTER TABLE run ADD COLUMN` + GRANT). Tidak mengunci tabel lama lebih dari `lock_timeout 5s`. Mundur: `db/down/0008_down.sql` (manual).
- Berkas baru: `compiler/paste.js` (dimuat sebelum `compiler/app.js`; ikut pola gated `compiler/`), `server/import/udtReport.js`.
- Tanpa dependensi baru.

## Pelanggaran aturan / hotspot
- `hotspot: compiler/app.js` (sekitar 1000 baris, satu IIFE: dashboard, formulir, impor, pengguna): tiap sprint menambah ke sini. Usul pecah per area (form, impor, dashboard) sebelum F27-F29.
- `hotspot: server/products.js` (pratinjau/simpan/info medium) ikut tumbuh; F27 otorisasi akan menyentuhnya juga.

## Tes F26 (jalankan per berkas)
`tests/33_f26_tempel_excel`, `tests/34_f26_pembanding_produk_baru`, `tests/35_f26_impor_laporan_udt`, `tests/36_f26_ui_browser` (Chrome agen CDP 9222; dilewati bila tidak aktif; `UDT_F26_EVID=<folder>` menyimpan tangkapan layar). Hasil penuh per berkas: `evidence/f26/npm_test_per_berkas.txt`. Tangkapan layar di `evidence/f26/`.
