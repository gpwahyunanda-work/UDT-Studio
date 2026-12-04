// F31 (sisi server): health tanpa login hanya {ok, env, schema_version} (versi build hanya admin); produk 8 titik waktu: Report/Summary dilewati dengan CATATAN.txt bahasa analis,
// Calculation tetap dibuat, dashboard membawa jumlah titik per run (dasar peringatan UI); tinggi baris kesimpulan Report (G53) ditambah tanpa mengubah struktur template.
// [LAPTOP: PostgreSQL 17 biasa]
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { createTestDb } from './helpers/db.js';
import { Client, loginAs, readerLoggedIn, adminLoggedIn } from './helpers/http.js';
import { handle } from '../server/app.js';

let db, A, R;
const T7 = [5, 10, 15, 20, 30, 45, 60], T8 = [5, 10, 15, 20, 30, 45, 60, 90];
const prof = (T, b) => T.map((t) => Math.min(100, Math.round(b + t * 0.9)));
const vs = (T, b) => [1, 2, 3].map((v) => ({ no: v, values: prof(T, b + v) }));
const uid = (n) => `00000000-0000-4000-c000-${String(n).padStart(12, '0')}`;
let nU = 0;
const run = (id, T, o) => A.post(`/api/products/${id}/runs`, { push_id: uid(++nU), medium: '4,5', variant: '', test_date: '2026-12-01', timepoints: T, kind: 'uji', batch: 'B-1', vessels: vs(T, 20), ...o });
async function mk(name, T) {
  const r = await A.post('/api/products', { product_name: name, strength: '10 mg', dosage_form: 'Tablet' }); assert.equal(r.status, 201, JSON.stringify(r.json)); const id = r.json.compile_id;
  for (const o of [{ kind: 'pembanding', brand: 'Zeta', batch: 'REF-1', vessels: vs(T, 25) }, { batch: 'U-1', vessels: vs(T, 22) }]) { const x = await run(id, T, o); assert.equal(x.status, 201, JSON.stringify(x.json)); }
  return id;
}
const exp = (id, qs) => handle(new Request(`https://udt.test/api/products/${id}/export?${qs}`, { headers: { cookie: A.cookie, 'x-forwarded-for': A.ip } }));
const bufOf = async (res) => Buffer.from(await res.arrayBuffer());
before(async () => { db = await createTestDb('f31'); A = await adminLoggedIn('10.31.1.1'); R = await readerLoggedIn('10.31.1.2'); });
after(async () => { if (db) await db.drop(); });

test('A1 health: tanpa login hanya {ok, env, schema_version}; pembaca juga tidak melihat versi; admin melihat versi build', async () => {
  const anon = await new Client().get('/api/health');
  assert.equal(anon.status, 200); assert.equal(anon.json.ok, true); assert.equal(anon.json.schema_version, 11);
  assert.ok(!('version' in anon.json), 'tanpa sesi: tidak ada version'); assert.deepEqual(Object.keys(anon.json).sort(), ['env', 'ok', 'request_id', 'schema_version']);
  assert.doesNotMatch(JSON.stringify(anon.json), /postgres|password|secret|udt_app|\b[0-9a-f]{40}\b/i);
  const rd = await R.get('/api/health'); assert.ok(!('version' in rd.json), 'pembaca: tidak ada version');
  const ad = await A.get('/api/health'); assert.equal(ad.status, 200); assert.ok('version' in ad.json, 'admin: ada version'); assert.equal(ad.json.schema_version, 11);
  const bad = await new Client(); bad.cookie = 'udt_session=ngawur'; assert.ok(!('version' in (await bad.get('/api/health')).json), 'cookie rusak: tetap tanpa version');
});

test('B1 produk 8 titik waktu: dashboard membawa jumlah titik; Calculation dibuat, Report dan Summary dilewati; CATATAN.txt bahasa analis', async () => {
  const id = await mk('Hanifa8', T8);
  const d = (await A.get(`/api/products/${id}/dashboard`)).json;
  const pts = d.runs.flatMap((r) => Object.values(r.prof).map((p) => p.points)); assert.ok(pts.length >= 2); assert.ok(pts.every((n) => n === 8), pts.join());
  const res = await exp(id, 'format=calcreport'); assert.equal(res.status, 200);
  const z = await JSZip.loadAsync(await bufOf(res)), names = Object.keys(z.files);
  assert.ok(names.some((n) => /Calculation/.test(n)), names.join('|')); assert.ok(!names.some((n) => /Report/.test(n) && n.endsWith('.xlsx')), 'tidak ada berkas Report: ' + names.join('|'));
  const note = await z.file('CATATAN.txt').async('string');
  assert.match(note, /8 titik waktu, sedangkan Report dan Summary resmi hanya memuat 7 titik waktu/); assert.match(note, /Data Anda tetap utuh di Compiler/); assert.match(note, /tetap mendapat Calculation/);
  assert.ok(!/template memuat/.test(note));
  const sm = await exp(id, 'format=summary'); assert.notEqual(sm.status, 500);
  assert.ok(sm.status === 422 || /titik waktu/.test(decodeURIComponent(sm.headers.get('x-catatan-ekspor') || '') + JSON.stringify(await sm.clone().json().catch(() => ({})))), 'Summary 8 titik tidak diam-diam: status ' + sm.status);
});

test('B2 produk 7 titik waktu tetap utuh: Calculation dan Report, tanpa CATATAN.txt', async () => {
  const id = await mk('Tujuh7', T7);
  const z = await JSZip.loadAsync(await bufOf(await exp(id, 'format=calcreport'))), names = Object.keys(z.files);
  assert.ok(names.some((n) => /Calculation/.test(n)) && names.some((n) => /Report/.test(n)), names.join('|')); assert.ok(!z.file('CATATAN.txt'));
});

test('C1 Report: tinggi baris kesimpulan (G53) ditambah (customHeight)', async () => {
  const id = await mk('Tujuh7b', T7);
  const z = await JSZip.loadAsync(await bufOf(await exp(id, 'format=calcreport')));
  const rep = Object.keys(z.files).find((n) => /Report\.xlsx$/.test(n)); const x = await JSZip.loadAsync(await z.file(rep).async('nodebuffer'));
  const sheets = Object.keys(x.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)); assert.ok(sheets.length >= 1);
  const xml = await x.file(sheets[0]).async('string');
  const row53 = /<row [^>]*\br="53"[^>]*>/.exec(xml); assert.ok(row53, 'baris 53 ada');
  const ht = Number(/\bht="([\d.]+)"/.exec(row53[0])[1]); assert.ok(ht >= 22.5, 'tinggi ' + ht); assert.match(row53[0], /customHeight="1"/);
});

test('D1 kontrak: kalimat reset approval menyebut baris comparison dan pembanding yang diketik', async () => {
  const fs = await import('node:fs/promises');
  const k = await fs.readFile(new URL('../docs/KONTRAK_API_COMPILER.md', import.meta.url), 'utf8');
  assert.match(k, /ditambah baris `comparison` \(jalur Studio\/impor\)/); assert.match(k, /Pembanding yang diketik \(F31\)/); assert.match(k, /TIDAK mereset approval/);
});
