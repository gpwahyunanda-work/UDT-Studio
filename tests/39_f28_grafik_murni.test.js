// F28: logika murni grafik Compiler (compiler/chart.js): skala sumbu x/y, penggabungan menit, urutan dan isi tooltip, penempatan tooltip, opacity sorotan, kontras warna.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { REPO } from './helpers/fixtures.js';
const ctx = vm.createContext({}); vm.runInContext(readFileSync(join(REPO, 'compiler', 'chart.js'), 'utf8'), ctx);
const C = ctx.UDTChart;
const J = (x) => JSON.parse(JSON.stringify(x));   // lintas konteks vm

test('Y1 sumbu y: bawaan 125 (kelipatan 25); naik otomatis bila ada nilai >125; kosong/NaN diabaikan', () => {
  assert.equal(C.niceYMax([]), 125); assert.equal(C.niceYMax([0, 50, 100, null, NaN]), 125); assert.equal(C.niceYMax([125]), 125);
  assert.equal(C.niceYMax([125.1]), 150); assert.equal(C.niceYMax([100, 149.9]), 150); assert.equal(C.niceYMax([150]), 150); assert.equal(C.niceYMax([151]), 175);
  assert.deepEqual(J(C.yTicks(125)), [0, 25, 50, 75, 100, 125]); assert.deepEqual(J(C.yTicks(150)), [0, 25, 50, 75, 100, 125, 150]);
  assert.deepEqual(J(C.yTicks(300)), [0, 50, 100, 150, 200, 250, 300], 'sumbu sangat tinggi: langkah 50 agar label tidak berdesakan');
});

test('X1 penggabungan menit: gabungan titik semua deret; indeks 0 selalu ada; null tidak menambah titik', () => {
  const TM = [0, 5, 10, 15, 20, 30, 45, 60, 90];
  const a = [0, 10, null, 50, null, 80, null, 95, null], b = [0, null, 40, null, null, 85, null, null, 100];
  const idx = J(C.unionIdx([a, b], TM));
  assert.deepEqual(idx.map((i) => TM[i]), [0, 5, 10, 15, 30, 60, 90]);
  assert.deepEqual(J(C.unionIdx([], TM)).map((i) => TM[i]), [0], 'tanpa deret hanya menit 0');
  assert.deepEqual(J(C.unionIdx([[0, null, null]], [0, 5, 10])), [0]);
});

test('X2 jarak proporsional waktu; label tidak berdesakan; 0 dan menit terakhir selalu berlabel', () => {
  assert.equal(C.xFrac(30, 60), 0.5); assert.equal(C.xFrac(5, 0), 0);
  const mins = [0, 5, 10, 15, 20, 30, 45, 60], pw = 340;
  const tk = J(C.thinTicks(mins, 60, pw, 22)); assert.equal(tk[0], 0); assert.equal(tk[tk.length - 1], 60);
  for (let i = 1; i < tk.length; i++) assert.ok((tk[i] - tk[i - 1]) / 60 * pw >= 22 - 1e-9, `jarak label ${tk[i - 1]}-${tk[i]}`);
  const dense = Array.from({ length: 61 }, (_, i) => i); const t2 = J(C.thinTicks(dense, 60, pw, 22)); assert.equal(t2[0], 0); assert.equal(t2.at(-1), 60); assert.ok(t2.length <= 16);
  for (let i = 1; i < t2.length; i++) assert.ok((t2[i] - t2[i - 1]) / 60 * pw >= 22 - 1e-9);
  assert.deepEqual(J(C.thinTicks([0, 60], 60, pw, 22)), [0, 60]);
});

test('X3 menit terdekat dari posisi kursor (proporsional, bukan indeks)', () => {
  const mins = [0, 5, 10, 60];
  assert.equal(C.nearestIdx(mins, 60, 0), 0); assert.equal(C.nearestIdx(mins, 60, 1), 3); assert.equal(C.nearestIdx(mins, 60, 0.08), 1);
  assert.equal(C.nearestIdx(mins, 60, 0.5), 2, 'menit 30 lebih dekat ke 10 (jarak 20) daripada ke 60 (jarak 30): jarak proporsional waktu, bukan indeks');
  assert.equal(C.nearestIdx(mins, 60, 0.7), 3);
});

const S = [
  { kind: 'batch', key: 'F0057C26A', code: 'F0057C26A', variant: '', label: 'F0057C26A', color: '#0072B2', shape: 0, avg: [0, 50, 80] },
  { kind: 'other', key: 'O', label: 'Crestor', color: '#666666', dash: true, avg: [0, 40, null] },
  { kind: 'batch', key: 'F0029E26A 50rpm', code: 'F0029E26A', variant: '50rpm', label: 'F0029E26A 50rpm', color: '#C05600', shape: 1, avg: [0, null, 101.6] },
  { kind: 'comp', key: 'C', label: 'Ezero', color: '#202729', avg: [0, 60, 90] },
  { kind: 'batch', key: 'F0029E26A 500mL', code: 'F0029E26A', variant: '500mL', label: 'F0029E26A 500mL', color: '#007F5F', shape: 2, avg: [0, 30, 70] }
];
const fmtR0 = (x) => String(Math.round(x));

test('T1 urutan tooltip: pembanding aktif, pembanding lain, lalu batch urut kode (varian numerik alami); masukan tidak diubah', () => {
  const before = S.map((s) => s.key);
  assert.deepEqual(J(C.orderSeries(S)).map((s) => s.key), ['C', 'O', 'F0029E26A 50rpm', 'F0029E26A 500mL', 'F0057C26A']);
  assert.deepEqual(S.map((s) => s.key), before);
});

test('T2 isi tooltip: judul "Menit N", nilai % dengan presisi Report (bulat), kosong ditulis "-" bukan 0', () => {
  const t = J(C.tooltipRows(S, 1, 5, fmtR0));
  assert.equal(t.title, 'Menit 5');
  assert.deepEqual(t.rows.map((r) => [r.key, r.text]), [['C', '60%'], ['O', '40%'], ['F0029E26A 50rpm', '-'], ['F0029E26A 500mL', '30%'], ['F0057C26A', '50%']]);
  const t2 = J(C.tooltipRows(S, 2, 60, fmtR0)); assert.equal(t2.rows.find((r) => r.key === 'O').text, '-'); assert.equal(t2.rows.find((r) => r.key === 'F0029E26A 50rpm').text, '102%');
  const z = J(C.tooltipRows([{ kind: 'batch', key: 'Z', code: 'Z', label: 'Z', avg: [0, 0] }], 1, 5, fmtR0)); assert.equal(z.rows[0].text, '0%', 'nilai 0 sungguhan tetap 0%, hanya kosong yang "-"');
  assert.match(C.ariaText(t), /^Menit 5: Ezero 60%; Crestor 40%; F0029E26A 50rpm -;/);
  assert.equal(t.rows.find((r) => r.key === 'C').color, '#202729'); assert.equal(t.rows.find((r) => r.key === 'F0057C26A').has, true); assert.equal(t.rows.find((r) => r.key === 'F0029E26A 50rpm').has, false);
});

test('T3 penempatan tooltip: di kanan garis; membalik ke kiri bila melewati tepi kanan; tidak keluar tepi kiri/atas/bawah', () => {
  let p = J(C.placeTip(100, 600, 380, 200, 115, 12)); assert.equal(p.left, 112); assert.equal(p.flipped, false);
  p = J(C.placeTip(560, 600, 380, 200, 115, 12)); assert.equal(p.flipped, true); assert.equal(p.left, 348); assert.ok(p.left + 200 <= 600);
  p = J(C.placeTip(100, 220, 380, 200, 115, 12)); assert.equal(p.flipped, true); assert.equal(p.left, 0, 'tidak muat di kedua sisi: rapat ke tepi kiri, tidak negatif');
  p = J(C.placeTip(100, 600, 100, 200, 115, 12)); assert.equal(p.top, 0, 'lebih tinggi dari plot: tidak negatif');
  p = J(C.placeTip(100, 600, 380, 200, 115, 12)); assert.ok(p.top >= 0 && p.top + 115 <= 380);
});

test('H1 sorotan: tanpa sorotan semua penuh; dengan sorotan batch terpilih penuh + lebih tebal, batch lain 0,2, pembanding 0,55', () => {
  assert.deepEqual(J(C.lineStyle('batch', 'A', null)), { opacity: 1, w: 1 }); assert.deepEqual(J(C.lineStyle('comp', 'C', '')), { opacity: 1, w: 1 });
  const on = J(C.lineStyle('batch', 'A', 'A')); assert.equal(on.opacity, 1); assert.ok(on.w > 1);
  const off = J(C.lineStyle('batch', 'B', 'A')); assert.equal(off.opacity, 0.2); assert.equal(off.w, 1);
  for (const kind of ['comp', 'other']) { const s = J(C.lineStyle(kind, 'X', 'A')); assert.equal(s.opacity, 0.55); assert.ok(s.opacity > off.opacity, 'pembanding lebih terbaca daripada batch yang diredupkan'); assert.equal(s.w, 1); }
});

test('W1 warna: heks dinormalkan; palet aman buta warna seluruhnya >= 3:1 terhadap latar putih; warna rendah-kontras digelapkan; kunci per produk+batch', () => {
  assert.equal(C.hexOk('#abc'), '#AABBCC'); assert.equal(C.hexOk(' #0072b2 '), '#0072B2'); assert.equal(C.hexOk('red'), ''); assert.equal(C.hexOk('#12345'), ''); assert.equal(C.hexOk(null), '');
  assert.ok(Math.abs(C.contrast('#000000', '#FFFFFF') - 21) < 1e-6); assert.ok(Math.abs(C.contrast('#FFFFFF', '#FFFFFF') - 1) < 1e-9);
  assert.equal(C.PALETTE.length, 8); assert.equal(new Set(C.PALETTE.map((p) => p.hex)).size, 8);
  for (const p of C.PALETTE) assert.ok(C.contrast(p.hex, C.BG) >= 3, `${p.name} ${p.hex} = ${C.contrast(p.hex, C.BG).toFixed(2)}`);
  const f = J(C.fixColor('#FFFF00')); assert.equal(f.adjusted, true); assert.ok(C.contrast(f.hex, C.BG) >= 3, f.hex);
  const ok = J(C.fixColor('#0072B2')); assert.deepEqual(ok, { hex: '#0072B2', adjusted: false }); assert.equal(C.fixColor('bukan-warna'), null);
  assert.equal(J(C.fixColor('#FFFFFF')).adjusted, true);
  assert.equal(C.colorKey(7, 'F0029E26A 50rpm'), 'udt_f28_color:7:F0029E26A 50rpm'); assert.notEqual(C.colorKey(7, 'A'), C.colorKey(8, 'A'));
});

test('W2 warna bawaan 8 slot di app.js juga >= 3:1 terhadap latar putih (kontras garis tetap terpenuhi tanpa pilihan pengguna)', () => {
  const src = readFileSync(join(REPO, 'compiler', 'app.js'), 'utf8'), m = /var SLOT = \[([^\]]+)\]/.exec(src); assert.ok(m);
  const slots = m[1].split(',').map((x) => x.trim().replace(/'/g, '')); assert.equal(slots.length, 8);
  for (const c of slots) assert.ok(C.contrast(c, C.BG) >= 3, `${c} = ${C.contrast(c, C.BG).toFixed(2)}`);
});

test('S1 kabel: halaman memuat chart.js sebelum app.js; app.js memakai fungsi murni (bukan duplikat); sumbu x/y tidak lagi tetap', () => {
  const html = readFileSync(join(REPO, 'compiler', 'index.html'), 'utf8'), app = readFileSync(join(REPO, 'compiler', 'app.js'), 'utf8');
  assert.ok(html.indexOf('/compiler/chart.js') > 0 && html.indexOf('/compiler/chart.js') < html.indexOf('/compiler/app.js'));
  assert.match(html, /compiler-f28\.css/);
  for (const f of ['niceYMax', 'unionIdx', 'thinTicks', 'nearestIdx', 'tooltipRows', 'placeTip', 'lineStyle', 'fixColor']) assert.match(app, new RegExp('UDTChart\\.' + f + '|CH\\.' + f), f);
  const panel = app.slice(app.indexOf('function panelHtml'), app.indexOf('var tabs4'));   // pratinjau di formulir input (drawPreviewChart) di luar lingkup F28
  assert.match(panel, /CH\.yTicks\(YMAX\)/); assert.match(panel, /CH\.thinTicks\(mins, maxT, pw\)/); assert.doesNotMatch(panel, /\[0, 25, 50, 75, 100\]/); assert.doesNotMatch(panel, /t % 10 === 0/);
  assert.match(app, /py\(85\)/, 'garis 85% tetap');
});
