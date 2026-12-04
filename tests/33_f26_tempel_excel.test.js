// F26 butir A: penguraian tempelan Excel (compiler/paste.js). Murni; tanpa basis data. Bukti: grid = persis baris tempelan, tanpa geser, tanpa tumpah.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { REPO } from './helpers/fixtures.js';

const ctx = vm.createContext({}); vm.runInContext(readFileSync(join(REPO, 'compiler', 'paste.js'), 'utf8'), ctx);
const P = (text, tp = [0, 5, 10, 15, 20, 30, 45, 60]) => JSON.parse(JSON.stringify(ctx.UDTPaste.parse(text, tp, 12, 9)));
const T = (...rows) => rows.map((r) => r.join('\t')).join('\n');
const MIN = [5, 10, 15, 20, 30, 45, 60, 90];
const V = { 1: [0, 17, 40, 70, 75, 88, 93, 104], 2: [0, 15, 39, 58, 81, 91, 98, 106], 3: [0, 10, 37, 63, 72, 82, 88, 98] };
const grid = (r) => Object.fromEntries(r.rows.map((x) => [x.no, r.minutes.slice(1).map((m) => Number(x.cells[m]))]));

test('A1 tempelan Bu Hanifa persis (5 baris): 3 vessel x 8 titik, tanpa geser, tanpa vessel 4-6', () => {
  const r = P(T(['Vessel', 'Minutes', '', '', ''], ['', ...MIN], [1, ...V[1]], [2, ...V[2]], [3, ...V[3]]));
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(r.minutes, [0, ...MIN]);
  assert.deepEqual(r.rows.map((x) => x.no), [1, 2, 3]);
  assert.deepEqual(grid(r), V);   // 0 jatuh di 5 menit (kolom pertama menit), 17 di 10 menit
  assert.equal(r.rows[0].cells[5], '0'); assert.equal(r.rows[0].cells[10], '17');
  assert.equal(r.info.vessels, 3); assert.equal(r.info.points, 8); assert.equal(r.info.filled, 24);
  assert.deepEqual(r.warnings, []);
});

test('A2 variasi: tanpa baris judul, tanpa nomor vessel, dengan kolom 0 menit, koma desimal, spasi', () => {
  const body = (f) => [1, 2, 3].map((n) => f(n, V[n]));
  // tanpa baris judul (hanya baris menit + vessel bernomor)
  let r = P(T(['', ...MIN], ...body((n, v) => [n, ...v]))); assert.deepEqual(grid(r), V);
  // tanpa nomor vessel (baris menit dengan sel kosong di depan, data tanpa nomor)
  r = P(T(['Vessel', ...MIN], ...body((n, v) => v))); assert.equal(r.ok, true, r.error); assert.deepEqual(grid(r), V); assert.equal(r.info.vessel_labels, false);
  // dengan kolom 0 menit di header dan di data
  r = P(T(['', 0, ...MIN], ...body((n, v) => [n, 0, ...v]))); assert.equal(r.ok, true, r.error); assert.deepEqual(r.minutes, [0, ...MIN]); assert.deepEqual(grid(r), V); assert.equal(r.info.zero_column, true);
  // kolom 0 menit berisi bukan 0: peringatan, bukan geser
  r = P(T(['', 0, ...MIN], [1, 3, ...V[1]])); assert.deepEqual(grid(r)[1], V[1]); assert.match(r.warnings.join(' '), /0 menit/);
  // koma desimal
  r = P(T(['', ...MIN], [1, '0,5', '17,25', 40, 70, 75, 88, 93, 104])); assert.equal(r.rows[0].cells[5], '0,5'); assert.equal(r.rows[0].cells[10], '17,25');
  // spasi (tanpa TAB): baris menit tanpa sel kosong di depan, nomor vessel di data
  r = P(['Vessel Minutes', MIN.join(' '), ...body((n, v) => `${n} ${v.join(' ')}`)].join('\n')); assert.equal(r.ok, true, r.error); assert.deepEqual(grid(r), V); assert.equal(r.info.separator, 'spasi'); assert.equal(r.info.vessel_labels, true);
  // spasi, tanpa judul, tanpa nomor: kolom ikut baris menit bertanda menit
  r = P([MIN.map((m) => m + "'").join(' '), ...body((n, v) => v.join(' '))].join('\n')); assert.equal(r.ok, true, r.error); assert.deepEqual(grid(r), V);
  // label "Vessel 1"
  r = P(T(['', ...MIN], ...body((n, v) => [`Vessel ${n}`, ...v]))); assert.deepEqual(r.rows.map((x) => x.no), [1, 2, 3]); assert.deepEqual(grid(r), V);
  // CRLF dan baris kosong
  r = P(T(['', ...MIN], [1, ...V[1]]).replace(/\n/g, '\r\n') + '\r\n\r\n'); assert.deepEqual(grid(r), { 1: V[1] });
});

test('A3 nomor vessel mengikuti tempelan (tidak diurutkan ulang) dan baris menit menentukan titik waktu', () => {
  const r = P(T(['', 5, 10, 20], [2, 10, 20, 30], [4, 11, 21, 31]));
  assert.deepEqual(r.rows.map((x) => x.no), [2, 4]); assert.deepEqual(r.minutes, [0, 5, 10, 20]);
  assert.deepEqual(grid(r), { 2: [10, 20, 30], 4: [11, 21, 31] });
  const u = P(T(['', 20, 5, 10], [1, 3, 1, 2]));   // menit tidak urut: nilai tetap menempel ke menitnya
  assert.deepEqual(u.minutes, [0, 5, 10, 20]); assert.equal(u.rows[0].cells[20], '3'); assert.equal(u.rows[0].cells[5], '1');
});

test('A4 jumlah kolom tidak sama: ditolak dengan alasan jelas, tidak menebak', () => {
  let r = P(T(['', 5, 10, 15], [1, 1, 2, 3, 4]));
  assert.equal(r.ok, false); assert.match(r.error, /vessel 1 punya 4 nilai/); assert.match(r.error, /3 kolom/);
  r = P(T([1, 1, 2, 3], [2, 4, 5, 6, 7, 8]));   // tanpa baris menit, 5 kolom bukan 7 atau 8
  assert.equal(r.ok, false); assert.match(r.error, /tanpa baris menit/); assert.match(r.error, /Salin juga baris menit/);
  r = P(T(['', 5, 10, 15], [1, 1, 2]));   // kurang: sel kosong + peringatan, bukan galat
  assert.equal(r.ok, true); assert.equal(r.rows[0].cells[15], ''); assert.match(r.warnings.join(' '), /Vessel 1.*lebih sedikit/);
});

test('A5 batas dan galat: >12 vessel, >9 titik, nomor ganda/di luar rentang, menit ganda, tanpa angka, kosong', () => {
  const many = Array.from({ length: 13 }, (_, i) => [i + 1, 50]);
  assert.match(P(T(['', 5], ...many)).error, /Maksimum 12 vessel/);
  assert.match(P(T(['', 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 1, 2, 3, 4, 5, 6, 7, 8, 9])).error, /melebihi 9/);
  assert.match(P(T(['', 5, 10], [1, 5, 6], [1, 7, 8])).error, /ganda/);
  assert.match(P(T(['', 5, 10], [13, 5, 6])).error, /antara 1 dan 12/);
  assert.match(P(T(['', 5, 5], [1, 5, 6])).error, /dua kali/);
  assert.match(P('Vessel\tMinutes').error, /Tidak ada angka/);
  assert.match(P('   \n\n').error, /Tempel dulu/);
  assert.equal(P(T(['', 5, 10], [1, 'abc', 6])).ok, true);   // sel bukan angka ditandai, tidak ditolak
  assert.match(P(T(['', 5, 10], [1, 'abc', 6])).warnings.join(' '), /bukan angka/);
});

test('A6 tanpa baris menit memakai titik waktu tabel (dengan atau tanpa kolom 0), tabel lama tidak bocor', () => {
  const v = [0, 10, 20, 30, 40, 50, 60];   // 7 nilai = 5..60 menit tanpa 0 (tabel punya 7 titik positif)
  let r = P(T(v), [0, 5, 10, 15, 20, 30, 45, 60]); assert.equal(r.ok, true, r.error); assert.deepEqual(r.minutes, [0, 5, 10, 15, 20, 30, 45, 60]); assert.equal(r.rows.length, 1);
  r = P(T([0, ...v]), [0, 5, 10, 15, 20, 30, 45, 60]); assert.equal(r.ok, true, r.error); assert.equal(r.info.filled, 7);
  r = P(T([1, ...v], [2, ...v.map((x) => x + 1)]), [0, 5, 10, 15, 20, 30, 45, 60]); assert.equal(r.ok, true, r.error); assert.deepEqual(r.rows.map((x) => x.no), [1, 2]);
});
