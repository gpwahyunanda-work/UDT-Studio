// F29 (sisi server): kolom medium tanpa data (Air) tidak tampil dan muncul otomatis bila ada data; hapus LUNAK produk + pulihkan (peran, alasan, audit, tanpa DELETE);
// ekspor hanya batch terpilih (daftar putih, 400); perbaikan tampilan Excel (rentang grafik, label grafik Summary, sel panjang dibungkus, baris vessel kosong disembunyikan, orientasi Summary).
// [LAPTOP: PostgreSQL 17 biasa]
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { createTestDb } from './helpers/db.js';
import { loginAs, readerLoggedIn, formdevLoggedIn } from './helpers/http.js';
import { loadWorkbook, hasFixtures } from './helpers/fixtures.js';
import { readWorkbook } from '../server/import/sheetReader.js';
import { handle } from '../server/app.js';
import { Pkg } from '../server/lib/xlsxTemplate.js';
import { selectBatches, parseBatchTokens } from '../server/exportBatches.js';

const skip = hasFixtures ? false : 'fixture sheet tidak ada';
let db, A, F, R, emp;
const T = [5, 10, 15, 20, 30, 45, 60], prof = (b) => T.map((_, i) => Math.min(100, b + i * 9)), vs = (b) => [1, 2, 3].map((v) => ({ no: v, values: prof(b + v) }));
const uid = (n) => `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`;
let nUid = 0;
const run = (id, o) => A.post(`/api/products/${id}/runs`, { push_id: uid(++nUid), medium: '4,5', batch: 'B-DEF', variant: '', test_date: '2026-12-01', timepoints: T, vessels: vs(30), kind: 'uji', ...o });
before(async () => {
  if (skip) return;
  db = await createTestDb('f29'); A = await loginAs('Admin F29', 'admin', '10.29.1.1'); F = await formdevLoggedIn('10.29.1.2'); R = await readerLoggedIn('10.29.1.3');
  const r = await A.post('/api/imports', readWorkbook(loadWorkbook('Empagliflozin25', 'Development of Empagliflozin 25 mg Tablet.xlsx', ['UDT_Release', 'UDT_pH_1_2', 'UDT_pH_4_5', 'UDT_pH_6_8']))); assert.equal(r.status, 201, JSON.stringify(r.json));
  emp = (await A.get('/api/products')).json.products.find((p) => /Empagliflozin 25/.test(p.name)).id;
});
after(async () => { if (db) await db.drop(); });

const exp = (id, qs, who = A) => handle(new Request(`https://udt.test/api/products/${id}/export?${qs}`, { headers: { cookie: who.cookie, 'x-forwarded-for': who.ip } }));
const bufOf = async (res) => Buffer.from(await res.arrayBuffer());
const dash = async (id) => (await A.get(`/api/products/${id}/dashboard`)).json;
const newProduct = async (name) => { const r = await A.post('/api/products', { product_name: name, strength: '10 mg', dosage_form: 'Tablet' }); assert.equal(r.status, 201, JSON.stringify(r.json)); return r.json.compile_id; };

test('A1 kolom Air: tidak tampil tanpa data; tiga pH baku selalu; muncul otomatis saat ada data Air (A-12)', { skip }, async () => {
  const d = await dash(emp), by = Object.fromEntries(d.media.map((m) => [m.id, m]));
  assert.equal(by.Air.visible, false); assert.equal(by.Air.has, false);
  for (const c of ['1,2', '4,5', '6,8', 'Release']) assert.equal(by[c].visible, true, c);
  const id = await newProduct('AirUji');
  assert.deepEqual((await dash(id)).media.filter((m) => m.visible).map((m) => m.id), ['1,2', '4,5', '6,8'], 'produk kosong: hanya tiga pH baku');
  { const o = await run(id, {}); assert.equal(o.status, 201, JSON.stringify(o.json)); }
  assert.equal((await dash(id)).media.find((m) => m.id === 'Air').visible, false);
  { const o = await run(id, { medium: 'Air', batch: 'AIR-1' }); assert.equal(o.status, 201, JSON.stringify(o.json)); }
  const d2 = await dash(id); assert.equal(d2.media.find((m) => m.id === 'Air').visible, true); assert.equal(d2.media.find((m) => m.id === 'Air').has, true);
});

test('A2 ekspor: medium tanpa data (Air) tidak membuat berkas/tab/catatan di Calculation & Report maupun Summary', { skip }, async () => {
  const res = await exp(emp, 'format=calcreport'); assert.equal(res.status, 200);
  const z = await JSZip.loadAsync(await bufOf(res)), names = Object.keys(z.files);
  assert.ok(names.length > 4); assert.ok(!names.some((n) => /\bAir\b/.test(n)), names.join('|'));
  const note = names.find((n) => /CATATAN/.test(n)); if (note) assert.ok(!/\bAir\b/.test(await z.file(note).async('string')));
  const sm = await Pkg.load(await bufOf(await exp(emp, 'format=summary'))); assert.ok(!sm.names().includes('Air'), sm.names().join('|'));
  assert.ok(!decodeURIComponent(res.headers.get('x-catatan-ekspor') || '').includes('Air'));
});

test('B1 hapus lunak: peran (pembaca 403, formdev boleh), konfirmasi + alasan + nama analis wajib, jumlah run, audit, baris tetap ada', { skip }, async () => {
  const id = await newProduct('HapusUji'); for (const [i, b] of ['H-1', 'H-2', 'H-3'].entries()) assert.equal((await run(id, { batch: b, vessels: vs(30 + i) })).status, 201);
  const url = `/api/products/${id}/delete`;
  assert.equal((await R.post(url, { confirm: true, reason: 'x', analyst_name: 'Pembaca' })).status, 403);
  assert.equal((await F.post(url, { reason: 'tanpa konfirmasi' })).status, 400);
  assert.equal((await F.post(url, { confirm: true, reason: '   ' })).status, 400, 'alasan wajib');
  assert.equal((await F.post(url, { confirm: true, reason: 'ok' }, { analyst: null })).status, 400, 'nama analis wajib');
  assert.equal((await F.post(url, { confirm: true, reason: 'ok', expected_runs: 99 })).status, 409, 'jumlah run di dialog usang');
  const before = (await db.owner.query('SELECT (SELECT count(*) FROM run WHERE compile_id=$1) AS r, (SELECT count(*) FROM run_value v JOIN run r ON r.run_id=v.run_id WHERE r.compile_id=$1) AS v', [id])).rows[0];
  const del = await F.post(url, { confirm: true, reason: 'produk uji dibuat salah', expected_runs: 3 }); assert.equal(del.status, 200, JSON.stringify(del.json));
  assert.deepEqual([del.json.deleted, del.json.run_count], [true, 3]);
  assert.ok(!(await A.get('/api/products')).json.products.some((p) => p.id === id), 'hilang dari daftar');
  assert.equal((await A.get(`/api/products/${id}/dashboard`)).status, 404); assert.equal((await A.get(`/api/products/${id}`)).status, 404);
  assert.equal((await exp(id, 'format=csv')).status, 404);
  assert.ok(!(await A.get('/api/compiles')).json.compiles.some((c) => c.compile_id === id));
  assert.equal((await F.post(url, { confirm: true, reason: 'lagi' })).status, 409, 'sudah terhapus');
  const after = (await db.owner.query('SELECT (SELECT count(*) FROM run WHERE compile_id=$1) AS r, (SELECT count(*) FROM run_value v JOIN run r ON r.run_id=v.run_id WHERE r.compile_id=$1) AS v, (SELECT deleted_at IS NOT NULL FROM compile WHERE compile_id=$1) AS d', [id])).rows[0];
  assert.deepEqual([after.r, after.v, after.d], [before.r, before.v, true], 'tidak ada baris yang dihapus fisik');
  const ev = (await db.owner.query("SELECT e.action, e.reason, a.name, e.user_id, (SELECT json_agg(json_build_object('f',c.field_name,'n',c.new_value)) FROM audit_change c WHERE c.event_id=e.event_id) AS ch FROM audit_event e JOIN analyst a ON a.analyst_id=e.analyst_id WHERE e.entity_type='compile' AND e.entity_id=$1 AND e.action='compile_delete'", [id])).rows;
  assert.equal(ev.length, 1); assert.equal(ev[0].action, 'compile_delete'); assert.equal(ev[0].reason, 'produk uji dibuat salah'); assert.equal(ev[0].name, 'Formdev Uji'); assert.ok(ev[0].user_id);
  assert.equal(ev[0].ch.find((c) => c.f === 'run_count').n, '3');
  const lst = (await F.get('/api/products/deleted')).json.products.find((p) => p.id === id); assert.ok(lst); assert.equal(lst.run_count, 3); assert.equal(lst.reason, 'produk uji dibuat salah'); assert.equal(lst.deleted_by, 'Formdev Uji');
  assert.equal((await R.get('/api/products/deleted')).status, 403);
  // identitas sama: impor dan pembuatan ditolak dengan petunjuk, bukan membuat salinan
  const dup = await A.post('/api/products', { product_name: 'HapusUji', strength: '10 mg', dosage_form: 'Tablet' }); assert.equal(dup.status, 409); assert.match(dup.json.error, /Produk terhapus/);
  // peran aplikasi tidak punya hak DELETE
  await assert.rejects(() => db.app.query('DELETE FROM compile WHERE compile_id=$1', [id]), /permission denied/);
  // pulihkan
  assert.equal((await R.post(`/api/products/${id}/restore`, { reason: 'x', analyst_name: 'P' })).status, 403);
  assert.equal((await F.post(`/api/products/${id}/restore`, { reason: '  ' })).status, 400);
  const rs = await F.post(`/api/products/${id}/restore`, { reason: 'salah hapus' }); assert.equal(rs.status, 200, JSON.stringify(rs.json)); assert.equal(rs.json.run_count, 3);
  assert.ok((await A.get('/api/products')).json.products.some((p) => p.id === id)); assert.equal((await dash(id)).runs.length, 3);
  assert.equal((await F.post(`/api/products/${id}/restore`, { reason: 'lagi' })).status, 409, 'tidak sedang terhapus');
  assert.deepEqual((await db.owner.query("SELECT action FROM audit_event WHERE entity_type='compile' AND entity_id=$1 AND action IN ('compile_delete','compile_restore') ORDER BY event_id", [id])).rows.map((x) => x.action), ['compile_delete', 'compile_restore']);
});

test('B2 hapus lunak produk 0 run diperbolehkan; impor ke produk terhapus 409; skrip purge tetap ada (hapus permanen oleh INDRA)', { skip }, async () => {
  const id = await newProduct('KosongUji');
  const d = await A.post(`/api/products/${id}/delete`, { confirm: true, reason: 'tidak jadi dipakai' }); assert.equal(d.status, 200); assert.equal(d.json.run_count, 0);
  const wb = readWorkbook(loadWorkbook('Empagliflozin25', 'Development of Empagliflozin 25 mg Tablet.xlsx', ['UDT_Release', 'UDT_pH_1_2', 'UDT_pH_4_5', 'UDT_pH_6_8']));
  const emptyName = (await db.owner.query('SELECT product_name FROM compile WHERE compile_id=$1', [id])).rows[0].product_name; assert.equal(emptyName, 'KosongUji');
  // hapus Empagliflozin 25 lalu impor lagi workbook yang sama: ditolak 409 (tidak diam-diam menulis ke produk tersembunyi)
  const e = await A.post(`/api/products/${emp}/delete`, { confirm: true, reason: 'uji impor' }); assert.equal(e.status, 200);
  const imp = await A.post('/api/imports', wb); assert.equal(imp.status, 409, JSON.stringify(imp.json)); assert.match(imp.json.error, /Produk terhapus/);
  assert.equal((await A.post(`/api/products/${emp}/restore`, { reason: 'selesai uji' })).status, 200);
  assert.equal((await dash(emp)).runs.length > 0, true);
});

test('C1 batches: daftar putih, 400 bila tidak ada, kunci bervarian, kode = semua varian, kosong = semua, koma atau berulang setara', { skip }, async () => {
  const d = await dash(emp), keys = d.runs.filter((r) => !r.comp).map((r) => r.key); assert.ok(keys.length >= 5, keys.join('|'));
  const bad = await exp(emp, 'format=calcreport&batches=TIDAK-ADA,' + encodeURIComponent(keys[0])); assert.equal(bad.status, 400);
  const bj = await bad.json(); assert.match(bj.error, /Batch tidak ada/); assert.ok(bj.details[0].startsWith('TIDAK-ADA'));
  assert.equal((await exp(emp, 'format=summary&batches=%27%3B%20DROP%20TABLE%20run%3B--')).status, 400);
  assert.deepEqual(parseBatchTokens(['a,b', 'c', ' a '], ['x']), ['a', 'b', 'c']);
  assert.deepEqual(parseBatchTokens(['kunci, berkoma'], ['kunci, berkoma']), ['kunci, berkoma'], 'kunci yang memuat koma tetap utuh bila cocok persis');
  const tabsOf = async (qs, fmt = 'calcreport') => {
    const r = await exp(emp, `format=${fmt}${qs}`); assert.equal(r.status, 200, qs);
    if (fmt === 'summary') return { summary: (await Pkg.load(await bufOf(r))).names() };
    const z = await JSZip.loadAsync(await bufOf(r)), out = {};
    for (const n of Object.keys(z.files).filter((x) => x.endsWith('.xlsx'))) out[n.replace(/^UDT .*? (Release|pH [\d,]+) - /, '$1 - ')] = (await Pkg.load(await z.file(n).async('nodebuffer'))).names();
    return out;
  };
  const all = await tabsOf('');
  const pick = keys.filter((k) => !/ /.test(k)).slice(0, 2); assert.equal(pick.length, 2);
  const one = await tabsOf('&batches=' + encodeURIComponent(pick[0])), two = await tabsOf('&batches=' + pick.map(encodeURIComponent).join('&batches='));
  const comma = await tabsOf('&batches=' + pick.map(encodeURIComponent).join(encodeURIComponent(',')).replaceAll('%2C', ','));
  assert.deepEqual(two, comma, 'batches berulang = dipisah koma');
  for (const [k, names] of Object.entries(two)) { if (!/Report/.test(k)) continue; assert.equal(names.length, 2, `${k}: tab Report = jumlah batch terpilih (2)`); assert.ok(names.every((n) => pick.some((p) => n.includes(p)))); }
  for (const [k, names] of Object.entries(one)) { if (/Report/.test(k)) assert.equal(names.length, 1, k); if (/Calculation/.test(k)) assert.equal(names.length, 2, `${k}: 1 batch uji + 1 pembanding`); }
  for (const [k, names] of Object.entries(all)) if (/Report/.test(k)) assert.ok(names.length > 2, `${k}: semua batch = lebih banyak`);
  assert.equal(Object.keys(await tabsOf('&batches=')).length, Object.keys(all).length, 'batches kosong = semua batch');
  // varian: kunci "kode varian" tepat, kode tanpa varian meluas ke semua variannya
  const withVar = keys.filter((k) => / /.test(k)); assert.ok(withVar.length >= 1);
  const exact = selectBatches({ runs: [], comparisons: [] }, { runs: d.runs }, [withVar[0]]); assert.deepEqual(exact.selected, [withVar[0]], 'kunci persis "kode varian"');
  const fake = { runs: [{ key: 'X 1', code: 'X' }, { key: 'X 2', code: 'X' }, { key: 'Y', code: 'Y' }] };
  assert.deepEqual(selectBatches({ runs: [], comparisons: [] }, fake, ['X']).selected.sort(), ['X 1', 'X 2'], 'kode tanpa baris sendiri = semua variannya');
  assert.deepEqual(selectBatches({ runs: [], comparisons: [] }, { runs: [...fake.runs, { key: 'X', code: 'X' }] }, ['X']).selected, ['X'], 'kunci persis diutamakan atas perluasan kode');
  // Summary: batch yang tidak dipilih tidak muncul di isi
  const sum = await Pkg.load(await bufOf(await exp(emp, 'format=summary&batches=' + encodeURIComponent(pick[0])))); let text = ''; for (const n of sum.names()) { const sh = await sum.sheet(n); for (let r = 1; r < 400; r++) for (const c of 'AB') { const v = sh.value(c + r); if (typeof v === 'string') text += v + '\n'; } }
  assert.ok(text.includes(pick[0])); assert.ok(!text.includes(pick[1]), `${pick[1]} tidak boleh ada di Summary`);
});

test('D1 tampilan Excel: grafik berhenti di titik waktu terakhir (tanpa kolom kosong = 0), sel kosong = celah, label grafik Summary = produk/batch nyata, sel panjang dibungkus, baris vessel kosong disembunyikan, Summary lanskap', { skip }, async () => {
  const z = await JSZip.loadAsync(await bufOf(await exp(emp, 'format=calcreport&batches=' + encodeURIComponent((await dash(emp)).runs.find((r) => !r.comp).key))));
  const rep = await Pkg.load(await z.file(Object.keys(z.files).find((n) => /pH 1,2 - Report/.test(n))).async('nodebuffer'));
  const tab = rep.names()[0], path = rep.rec(tab).path, d = await rep.drawingOf(path); const charts = await rep.chartsOf(d.path); assert.equal(charts.length, 1);
  const cx = await rep.text(charts[0].path);
  assert.ok(/<c:dispBlanksAs val="gap"\/>/.test(cx)); assert.deepEqual([...new Set([...cx.matchAll(/<c:f>[^<]*:\$([A-Z]+)\$\d+<\/c:f>/g)].map((m) => m[1]))], ['M'], 'sampai kolom M (7 titik waktu), bukan N');
  assert.ok(cx.includes(`'${tab}'!`), 'rujukan ke tab sendiri');
  const sh = await rep.sheet(tab), raw = await rep.text(path);
  assert.ok(/<mergeCell ref="E15:O15"\/>/.test(raw) || sh.value('E15').length < 60, 'acuan metode panjang digabung dan dibungkus');
  assert.ok([...raw.matchAll(/<row r="(\d+)"[^>]*hidden="1"/g)].map((m) => Number(m[1])).includes(74), 'vessel 12 kosong disembunyikan');
  assert.ok(!/<row r="6[3-5]"[^>]*hidden="1"/.test(raw), 'baris vessel berisi tidak disembunyikan');
  const sm = await Pkg.load(await bufOf(await exp(emp, 'format=summary&batches=' + encodeURIComponent((await dash(emp)).runs.find((r) => !r.comp).key))));
  const stab = sm.names()[0], sraw = await sm.text(sm.rec(stab).path); assert.match(sraw, /<pageSetup[^>]*orientation="landscape"/);
  const sd = await sm.drawingOf(sm.rec(stab).path), sch = await sm.chartsOf(sd.path); assert.ok(sch.length >= 1);
  for (const c of sch) { const x = await sm.text(c.path); assert.ok(!/Ezero|Vastrol 20 mg|Crestor/.test(x), 'label contoh template tidak tersisa'); assert.match(x, /Jardiance|Empagliflozin/); assert.ok(/<c:dispBlanksAs val="gap"\/>/.test(x)); }
});
