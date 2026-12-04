# NOTES F28: grafik UDT di Compiler (hover menit-kadar, sorotan batch, warna, sumbu x/y)

Basis: F27 (b793c1d). Cabang `feat/compile-s1`, lokal saja (tanpa push/deploy, tanpa migrasi, tanpa perubahan server). Hanya grafik Compiler: `compiler/app.js`, berkas baru `compiler/chart.js` dan `compiler/compiler-f28.css`, `compiler/index.html` (dua tag). Empat kartu 2x2 dan chip = matriks tidak berubah (diuji).

## Arsitektur
- `compiler/chart.js` (`window.UDTChart`) = logika MURNI tanpa DOM: `niceYMax`, `yTicks`, `unionIdx`, `thinTicks`, `nearestIdx`, `orderSeries`, `tooltipRows`, `ariaText`, `placeTip`, `lineStyle`, `fixColor`/`contrast`/`PALETTE`, `colorKey`. Diuji tanpa peramban (tests/39).
- `compiler/app.js`: `panelHtml` kini membangun deret per medium (`seriesFor`), menyimpan `st.cd[medium]` (menit, skala) untuk interaksi; penanganan hover/keyboard/sentuh/sorotan memakai delegasi di `#panels` (tahan render ulang). Sorotan tidak merender ulang; hanya mengubah `opacity`/`stroke-width` lewat `lineStyle`.

## Butir kartu
1. **Hover menit-kadar.** Garis penuntun putus-putus + cincin pada titik yang bernilai + tooltip "Menit N". Urutan: pembanding aktif, pembanding lain, lalu batch urut kode (varian dibandingkan secara numerik alami: "50rpm" sebelum "500mL"). Nilai kosong = `-` (bukan 0; 0 sungguhan tetap `0%`). Angka = `fmtR` (bulat, format Report). Tooltip membalik ke kiri di tepi kanan dan dijepit di dalam plot. Aksesibel: plot `tabindex=0 role=group` dengan label, panah kiri/kanan, Home/End, Esc menutup; tooltip `role=tooltip` + `aria-describedby`; teks ringkas diumumkan lewat live region saat pindah dengan keyboard. Sentuh: ketuk titik menampilkan tooltip, ketuk di luar menutup.
2. **Sorotan batch.** Klik chip, nama di legenda (kini tombol), atau garisnya (area klik 12 px transparan). Batch lain opacity 0,2; sorotan tebal x1,8; pembanding/originator 0,55. Berlaku di semua kartu sekaligus; klik lagi atau Esc mengembalikan; Enter/Spasi pada chip bekerja. Chip kini `role=button` + `aria-pressed`.
3. **Warna.** Tombol "Warna batch" di legenda membuka dialog: pemilih warna bebas + 8 warna palet aman buta warna (dasar Okabe-Ito, digelapkan agar tiap warna >= 3:1 terhadap putih; diuji) + "Kembalikan warna standar". Tersimpan di `localStorage` kunci `udt_f28_color:<produk>:<batch>` (per peramban/pengguna peramban, per produk dan batch). Warna bebas dengan kontras < 3:1 digelapkan otomatis dan diumumkan. Warna dibaca ulang lewat `fixColor` setiap render, jadi nilai rusak/berkontras rendah di penyimpanan tidak pernah tampil. Garis, penanda matriks, legenda, chip, dan PNG ekspor memakai `sty()` yang sama.
4. **Sumbu x.** Titik sumbu = gabungan menit semua deret yang digambar pada medium itu (+ menit 0); posisi proporsional waktu terhadap menit terakhir medium itu; satu tanda kecil per menit data; label ditipiskan (`thinTicks`, jarak >= 22 satuan) agar tidak berdesakan, 0 dan menit terakhir selalu berlabel.
5. **Sumbu y.** 0-125 (kelipatan 25) bawaan; naik otomatis ke kelipatan 25 berikutnya bila ada nilai > 125 (langkah label 50 bila > 250). Satu skala untuk keempat kartu (agar perbandingan antar medium jujur). Garis 85% tetap, diuji tepat pada skala baru.

## Keputusan / catatan
- Aprion 150 mg pada data nyata: rerata tertinggi 124% (di bawah 125), jadi skala tetap 125; pemicu naik-otomatis dibuktikan pada data uji tinggi (tests/40 A: sumbu 0-150) dan pada fungsi murni. Garis pembanding yang menembus 100% kini terlihat penuh (sebelumnya terpotong di 110).
- Gaya garis pembanding tidak diubah (aktif = hitam tebal, lain = putus-putus); mockup tim menggambar originator putus-putus, tetapi kartu tidak meminta perubahan gaya dan legenda/PNG/uji lama mengunci gaya sekarang.
- Pratinjau grafik di formulir input (`drawPreviewChart`) tidak disentuh (di luar 4 kartu).
- Tooltip memakai warna tetap terang karena area plot (SVG) putih di tema terang maupun gelap.
- Latar acuan kontras = `#FFFFFF` (`UDTChart.BG`).
- Keterbatasan: tes sentuh memakai emulasi sentuh CDP, bukan perangkat nyata. Tooltip tidak diumumkan pembaca layar saat hover mouse (hanya keyboard), disengaja agar tidak berisik.

## Pengujian
- tests/39_f28_grafik_murni (11 uji, murni): skala y, gabungan menit, label sumbu, menit terdekat, urutan/isi tooltip, penempatan tooltip, opacity sorotan, kontras warna (palet + 8 warna bawaan), kabel app.js/index.html.
- tests/40_f28_ui_browser (7 uji, Chrome agen CDP 9222; dilewati bila tidak aktif): sumbu x/y di DOM, hover + tepi kanan, keyboard + ARIA, sentuh, sorotan lintas kartu, warna + localStorage + reset + kontras, tata letak 2x2.
- Hasil per berkas: `evidence/f28/npm_test_per_berkas.txt`.
- Bukti: `evidence/f28/*_sebelum.png` dan `*_sesudah.png` (Aprion 150 mg, Empagliflozin 25 mg, Vastrol 20 mg), `*_hover*.png`, `*_sorot.png`, `*_dialog_warna.png`, dan `uji/` (keluaran tests/40). Skrip: `scripts/f28_serve.mjs`, `f28_shot.mjs`, `f28_hover_shot.mjs` (bukan bagian rilis).
- Cara menjalankan di laptop: klaster `udt-f27-pg` (54340) dengan `UDT_TEST_PG` dan `UDT_TEST_PG_PASSWORD`; hindari menjalankan peladen bukti bersamaan dengan tes (peran `udt_app` di klaster di-reset oleh `createTestDb`).

## Langkah deploy untuk INDRA
Tanpa migrasi. Berkas baru `compiler/chart.js` dan `compiler/compiler-f28.css` (pola `compiler/` sudah gated); jalankan `node scripts/build_public.mjs` seperti biasa agar `server/gated/` memuatnya.
