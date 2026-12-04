// F26 butir D: deteksi jenis berkas unggahan + impor langsung dari berkas hasil UDT Studio (Calculation). [LAPTOP: PostgreSQL 17 biasa]
// Bukti gelang tertutup: ekspor F24 (Master Calculation terisi) -> diunggah balik ke produk lain -> nilai vessel, peran, dan f2 sama dengan sumber.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import ExcelJS from 'exceljs';
import { createTestDb } from './helpers/db.js';
import { loggedIn } from './helpers/http.js';
import { REPO } from './helpers/fixtures.js';
import { handle } from '../server/app.js';
import { classifyUpload, parseDateLoose, mediumCodeFromDesc } from '../server/import/udtReport.js';
import { readXlsxTabs } from '../server/import/xlsxReader.js';

let db, W, src, dst;
const T = [5, 10, 15, 20, 30, 45, 60];
const prof = (b) => T.map((_, i) => Math.min(99, b + i * 9));
const vessels = (b) => [0, 1, 2].map((v) => ({ no: v + 1, values: prof(b + v * 0.5).map((x) => Math.round(x * 100) / 100) }));
const run = (o) => ({ medium: '6,8', variant: '', test_date: '2026-12-01', timepoints: T, ...o });
const uid = (n) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
before(async () => {
  db = await createTestDb('f26imp'); W = await loggedIn('Analis Impor F26', '10.26.2.1');
  for (const [name, set] of [['Sumber', 'src'], ['Tujuan', 'dst']]) { const r = await W.post('/api/products', { product_name: name, strength: '10 mg', dosage_form: 'Tablet', api: 'Zatx' }); assert.equal(r.status, 201); if (set === 'src') src = r.json.compile_id; else dst = r.json.compile_id; }
  const save = async (b, n) => { const r = await W.post(`/api/products/${src}/runs`, { push_id: uid(n), ...b }); assert.equal(r.status, 201, JSON.stringify(r.json)); };
  await save(run({ kind: 'pembanding', brand: 'Merek Acuan', batch: 'REF-9', vessels: vessels(40), meta: { volume_text: '900', apparatus_text: '2 (Paddle) \u00b7 50 rpm' } }), 1);
  await save(run({ batch: 'UJI-A', vessels: vessels(41), comparator: 'REF-9' }), 2);
  await save(run({ batch: 'UJI-B', vessels: vessels(45), comparator: 'REF-9', test_date: '2026-12-02' }), 3);
});
after(async () => { if (db) await db.drop(); });

const post = (file, buf, { dry = true, cid = dst, name = 'Analis Impor F26' } = {}) => handle(new Request(`https://udt.test/api/imports/xlsx${dry ? '?dry=1' : ''}`, { method: 'POST', headers: { cookie: W.cookie, origin: 'https://udt.test', 'x-file-name': encodeURIComponent(file), 'x-analyst-name': encodeURIComponent(name), ...(cid ? { 'x-compile-id': String(cid) } : {}), 'content-type': 'application/octet-stream' }, body: buf })).then(async (r) => ({ status: r.status, json: await r.json() }));
let zipFiles;
async function files() {
  if (zipFiles) return zipFiles;
  const res = await handle(new Request(`https://udt.test/api/products/${src}/export?format=calcreport`, { headers: { cookie: W.cookie, 'x-forwarded-for': W.ip } }));
  assert.equal(res.status, 200); const z = await JSZip.loadAsync(Buffer.from(await res.arrayBuffer()));
  zipFiles = {}; for (const n of Object.keys(z.files)) if (n.endsWith('.xlsx')) zipFiles[n] = await z.files[n].async('nodebuffer');
  return zipFiles;
}
const pick = async (re) => { const f = await files(); const n = Object.keys(f).find((x) => re.test(x)); assert.ok(n, 'berkas ' + re + ' ada di zip: ' + Object.keys(f)); return [n.replace(/^.*\//, ''), f[n]]; };

test('D1 deteksi jenis: Calculation dikenali, Report/Summary/berkas asing tidak dianggap sheet lama; helper tanggal dan medium', async () => {
  const [cn, cb] = await pick(/ - Calculation\.xlsx$/), [rn, rb] = await pick(/ - Report\.xlsx$/);
  assert.equal(classifyUpload(await readXlsxTabs(cb), cn).kind, 'udt_calculation');
  assert.equal(classifyUpload(await readXlsxTabs(rb), rn).kind, 'udt_report');
  const wb = new ExcelJS.Workbook(); wb.addWorksheet('Sheet1').getCell('A1').value = 'x'; const buf = Buffer.from(await wb.xlsx.writeBuffer());
  assert.equal(classifyUpload(await readXlsxTabs(buf), 'acak.xlsx').kind, 'tidak_dikenal');
  assert.equal(classifyUpload(await readXlsxTabs(readFileSync(join(REPO, 'tests', 'fixtures', 'Development of Minia 10 mg Tablet.xlsx'))), 'Development of Minia 10 mg Tablet.xlsx').kind, 'sheet_lama');
  assert.equal(parseDateLoose(': 4 Dec 2026'), '2026-12-04'); assert.equal(parseDateLoose('04 December 2026'), '2026-12-04'); assert.equal(parseDateLoose('December 4, 2026'), '2026-12-04'); assert.equal(parseDateLoose('2026-12-04'), '2026-12-04'); assert.equal(parseDateLoose('31/02/2026'), null); assert.equal(parseDateLoose(''), null);
  assert.equal(mediumCodeFromDesc('Buffer Phosphate pH 6,8'), '6,8'); assert.equal(mediumCodeFromDesc('Simulated Gastric Fluid (Buffer pH 1.2)'), '1,2'); assert.equal(mediumCodeFromDesc('Release (HCl 0,1 N)'), 'Release'); assert.equal(mediumCodeFromDesc('Air'), 'Air'); assert.equal(mediumCodeFromDesc('Larutan X', 'pH 4,5'), '4,5'); assert.equal(mediumCodeFromDesc('Larutan X', 'Tab'), null);
});

test('D2 pesan: laporan UDT (Report) dan berkas asing ditolak dengan bahasa analis + petunjuk berkas yang diterima (bukan "compile: wajib untuk impor")', async () => {
  const [rn, rb] = await pick(/ - Report\.xlsx$/);
  const r = await post(rn, rb); assert.equal(r.status, 400); assert.match(r.json.error, /tampak seperti laporan UDT \(tab Report\), bukan sheet "Development of/);
  assert.doesNotMatch(JSON.stringify(r.json), /compile: wajib untuk impor|runs: minimal satu run/); assert.match(r.json.details.join(' '), /Calculation/); assert.match(r.json.details.join(' '), /Berkas yang diterima/);
  const wb = new ExcelJS.Workbook(); wb.addWorksheet('Sheet1').getCell('A1').value = 'x'; const odd = Buffer.from(await wb.xlsx.writeBuffer());
  const o = await post('catatan.xlsx', odd); assert.equal(o.status, 400); assert.match(o.json.error, /tidak dikenali/); assert.doesNotMatch(JSON.stringify(o.json), /compile: wajib untuk impor/);
  const [cn, cb] = await pick(/ - Calculation\.xlsx$/);
  const nopick = await post(cn, cb, { cid: null }); assert.equal(nopick.status, 400); assert.match(JSON.stringify(nopick.json), /Pilih produk tujuan/);
  const gone = await post(cn, cb, { cid: 999999 }); assert.equal(gone.status, 404);
});

test('D3 impor Calculation: periksa (tanpa simpan) lalu simpan; nilai vessel, peran, f2 sama dengan sumber; impor ulang tidak menggandakan', async () => {
  const [cn, cb] = await pick(/ - Calculation\.xlsx$/);
  const d = await post(cn, cb); assert.equal(d.status, 200, JSON.stringify(d.json)); assert.equal(d.json.kind, 'udt_calculation'); assert.equal(d.json.dry, true); assert.equal(d.json.target.id, dst);
  assert.deepEqual(d.json.tabs.map((x) => [x.role, x.batch, x.status]).sort(), [['reference', 'REF-9', 'baru'], ['uji', 'UJI-A', 'baru'], ['uji', 'UJI-B', 'baru']]);
  assert.equal((await db.owner.query('SELECT count(*)::int AS n FROM run WHERE compile_id=$1', [dst])).rows[0].n, 0, 'dry-run tidak menyimpan');
  const s = await post(cn, cb, { dry: false }); assert.equal(s.status, 201, JSON.stringify(s.json)); assert.equal(s.json.counts.baru, 3);
  const q = async (id) => (await db.owner.query(`SELECT b.batch_no, m.code, r.test_date::text AS d, r.source, r.role_declared, (SELECT json_agg(json_build_object('v', v.vessel_no, 's', v.seq, 'p', v.pct::float8) ORDER BY v.vessel_no, v.seq) FROM run_value v WHERE v.run_id=r.run_id) AS vals FROM run r JOIN batch b USING (batch_id) JOIN medium m USING (medium_id) WHERE r.compile_id=$1 ORDER BY b.batch_no`, [id])).rows;
  const A = await q(src), B = await q(dst); assert.equal(B.length, 3);
  for (let i = 0; i < 3; i++) {
    assert.deepEqual([B[i].batch_no, B[i].code, B[i].d, B[i].role_declared], [A[i].batch_no, A[i].code, A[i].d, A[i].role_declared], 'identitas ' + B[i].batch_no);
    assert.equal(B[i].vals.length, A[i].vals.length); B[i].vals.forEach((x, k) => { assert.equal(x.v, A[i].vals[k].v); assert.equal(x.s, A[i].vals[k].s); assert.ok(Math.abs(x.p - A[i].vals[k].p) < 1e-6, `${B[i].batch_no} v${x.v} s${x.s}: ${x.p} vs ${A[i].vals[k].p}`); });
  }
  assert.equal(B[0].source, 'studio');
  const ds = (await W.get(`/api/products/${src}/dashboard`)).json, dd = (await W.get(`/api/products/${dst}/dashboard`)).json;
  assert.deepEqual(dd.comp_order, ['REF-9']);
  for (const key of ['UJI-A', 'UJI-B']) assert.ok(Math.abs(dd.cells['REF-9'][key]['6,8'].f2 - ds.cells['REF-9'][key]['6,8'].f2) < 1e-6, 'f2 ' + key);
  const again = await post(cn, cb, { dry: false }); assert.equal(again.status, 201); assert.equal(again.json.counts.sama_persis, 3); assert.equal((await db.owner.query('SELECT count(*)::int AS n FROM run WHERE compile_id=$1', [dst])).rows[0].n, 3, 'impor ulang tidak menggandakan');
  const jejak = (await db.owner.query("SELECT count(*)::int AS n FROM audit_event WHERE action='ingest_commit' AND entity_id=$1", [dst])).rows[0].n; assert.ok(jejak >= 1);
});

test('D4 berkas Calculation yang belum terhitung (rumus tanpa hasil) atau medium tak dikenal: galat spesifik per tab', async () => {
  const [cn, cb] = await pick(/ - Calculation\.xlsx$/);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(cb); const ws = wb.worksheets[0];
  for (let r = 55; r <= 66; r++) for (let c = 4; c <= 12; c++) { const cell = ws.getCell(r, c); cell.value = cell.value && cell.value.formula ? { formula: cell.value.formula } : cell.value; }   // hapus hasil tersimpan
  const bad = await post('UDT X - Calculation.xlsx', Buffer.from(await wb.xlsx.writeBuffer())); assert.equal(bad.status, 400); assert.match(bad.json.details.join(' '), /belum terhitung/); assert.match(bad.json.details.join(' '), new RegExp(`Tab "${ws.name.replace(/[()+.*?[\]\\]/g, '\\$&')}"`));
  const wb2 = new ExcelJS.Workbook(); await wb2.xlsx.load(cb); wb2.worksheets[0].getCell('E6').value = ': Larutan tanpa pH'; wb2.worksheets[0].name = 'Tab Aneh';
  const bad2 = await post('UDT Y - Calculation.xlsx', Buffer.from(await wb2.xlsx.writeBuffer())); assert.equal(bad2.status, 400); assert.match(bad2.json.details.join(' '), /medium tidak dikenali/);
});

test('D5 sheet lama tetap berfungsi dan pesan lama tetap spesifik (tidak ada regresi)', async () => {
  const MINI = readFileSync(join(REPO, 'tests', 'fixtures', 'Development of Minia 10 mg Tablet.xlsx'));
  const ok = await post('Development of Minia 10 mg Tablet.xlsx', MINI, { cid: null }); assert.equal(ok.status, 200, JSON.stringify(ok.json)); assert.ok(ok.json.runs > 0); assert.equal(ok.json.kind, undefined);
  const nm = await post('Development of Minia.xlsx', MINI, { cid: null }); assert.equal(nm.status, 400); assert.match(nm.json.details[0], /tidak berpola/);
});
