// F26 butir B/F/G (sisi server): pembanding dan produk baru tanpa Studio, identitas medium yang diketik, peran data eksplisit. [LAPTOP: PostgreSQL 17 biasa]
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTestDb } from './helpers/db.js';
import { loggedIn } from './helpers/http.js';
import { REPO } from './helpers/fixtures.js';

let db, W, id;
before(async () => {
  db = await createTestDb('f26'); W = await loggedIn('Analis F26', '10.26.1.1');
  const r = await W.post('/api/products', { product_name: 'Barua', strength: '10 mg', dosage_form: 'Tablet' }); assert.equal(r.status, 201, JSON.stringify(r.json)); id = r.json.compile_id;
});
after(async () => { if (db) await db.drop(); });

const T = [5, 10, 15, 20, 30, 45, 60];
const prof = (base) => T.map((_, i) => Math.min(100, base + i * 9));
const vessels = (base, n = 3) => Array.from({ length: n }, (_, v) => ({ no: v + 1, values: prof(base + v) }));
const body = (o = {}) => ({ medium: '1,2', batch: 'B-UJI-1', variant: '', test_date: '2026-12-04', timepoints: T, vessels: vessels(30), ...o });
const dash = async () => (await W.get(`/api/products/${id}/dashboard`)).json;
const save = (b, pid) => W.post(`/api/products/${id}/runs`, { push_id: pid, ...b });
const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('G1 produk uji tersimpan TANPA pembanding tidak tampil sebagai "Pembanding aktif" (peran tercatat uji)', async () => {
  const pv = await W.post(`/api/products/${id}/runs/preview`, body()); assert.equal(pv.status, 200, JSON.stringify(pv.json)); assert.equal(pv.json.f2, null);
  const s = await save(body(), uid(1)); assert.equal(s.status, 201, JSON.stringify(s.json));
  const d = await dash();
  assert.deepEqual(d.comp_order, [], 'tidak ada pembanding: yang tersimpan hanya produk uji');
  assert.equal(d.runs.length, 1); assert.equal(d.runs[0].comp, false); assert.equal(d.runs[0].prof['1,2'].role, 'uji');
  const role = (await db.owner.query("SELECT role_declared FROM run WHERE run_id=$1", [s.json.run_id])).rows[0].role_declared; assert.equal(role, 'uji');
});

test('F1 produk BARU: data pembanding langsung diisi tanpa Studio; merek wajib; peran pembanding; muncul sebagai Pembanding aktif', async () => {
  const miss = await W.post(`/api/products/${id}/runs/preview`, body({ kind: 'pembanding', batch: 'REF-1' }));
  assert.equal(miss.status, 400); assert.match(JSON.stringify(miss.json), /merek pembanding: wajib/);
  const bad = await W.post(`/api/products/${id}/runs/preview`, body({ kind: 'lain', batch: 'REF-1', brand: 'Zeta' })); assert.equal(bad.status, 400); assert.match(JSON.stringify(bad.json), /jenis data/);
  const pv = await W.post(`/api/products/${id}/runs/preview`, body({ kind: 'pembanding', brand: 'Zeta', batch: 'REF-1', vessels: vessels(34) }));
  assert.equal(pv.status, 200, JSON.stringify(pv.json)); assert.equal(pv.json.f2, null); assert.ok(pv.json.checks.some((c) => /PEMBANDING \(Zeta\)/.test(c.text)));
  const s = await save(body({ kind: 'pembanding', brand: 'Zeta', batch: 'REF-1', vessels: vessels(34) }), uid(2)); assert.equal(s.status, 201, JSON.stringify(s.json));
  const d = await dash();
  assert.deepEqual(d.comp_order, ['REF-1']); assert.equal(d.comps['REF-1'].name, 'Zeta');
  assert.equal(d.runs.find((r) => r.key === 'B-UJI-1').comp, false, 'produk uji tetap uji');
  // pembanding menjadi acuan f2 produk uji (Langkah 4), tanpa baris comparison tersimpan
  const cell = d.cells['REF-1']['B-UJI-1']['1,2']; assert.ok(Number.isFinite(cell.f2), 'f2 resmi dihitung dari pembanding yang diketik');
  const info = (await W.get(`/api/products/${id}`)).json; assert.deepEqual(info.comparators.map((c) => c.lot), ['REF-1']);
});

test('F2 uji baru memakai pembanding yang diketik: pratinjau menghitung f2 resmi Langkah 4; satu batch tidak boleh dua peran', async () => {
  const pv = await W.post(`/api/products/${id}/runs/preview`, body({ batch: 'B-UJI-2', comparator: 'REF-1', vessels: vessels(31) }));
  assert.equal(pv.status, 200, JSON.stringify(pv.json)); assert.ok(pv.json.f2 && Number.isFinite(pv.json.f2.langkah4.f2)); assert.equal(pv.json.comparator.name, 'Zeta');
  const s = await save(body({ batch: 'B-UJI-2', comparator: 'REF-1', vessels: vessels(31) }), uid(3)); assert.equal(s.status, 201); assert.ok(Number.isFinite(s.json.f2_langkah4));
  const dupU = await W.post(`/api/products/${id}/runs/preview`, body({ kind: 'pembanding', brand: 'Zeta', batch: 'B-UJI-1' }));
  assert.equal(dupU.status, 400); assert.match(JSON.stringify(dupU.json), /sudah dipakai sebagai produk uji/);
  const dupR = await W.post(`/api/products/${id}/runs/preview`, body({ batch: 'REF-1' })); assert.equal(dupR.status, 400); assert.match(JSON.stringify(dupR.json), /sudah dipakai sebagai pembanding/);
  // pembanding yang sama untuk medium lain (batch sama, medium beda) boleh
  const m2 = await save(body({ kind: 'pembanding', brand: 'Zeta', batch: 'REF-1', medium: '4,5', vessels: vessels(36) }), uid(4)); assert.equal(m2.status, 201, JSON.stringify(m2.json));
});

test('B1 identitas medium yang diketik (volume, alat dan kecepatan, metode): medium baru memakai teks ketikan; medium ada -> diperbarui dan tercatat di jejak', async () => {
  const meta = { volume_text: '900 mL', apparatus_text: 'Apparatus 2 \u00b7 50 rpm', method: 'HPLC metode uji A' };
  const s = await save(body({ batch: 'B-UJI-3', medium: '6,8', vessels: vessels(32), meta }), uid(5)); assert.equal(s.status, 201, JSON.stringify(s.json));
  const m = (await db.owner.query("SELECT volume_text, apparatus, rpm_text, method FROM medium WHERE compile_id=$1 AND code='6,8'", [id])).rows[0];
  assert.deepEqual(m, { volume_text: '900 mL', apparatus: 'Apparatus 2', rpm_text: '50 rpm', method: 'HPLC metode uji A' });
  // medium sudah ada, analis mengetik nilai lain (hanya volume): bagian lain tidak berubah
  const s2 = await save(body({ batch: 'B-UJI-4', medium: '6,8', vessels: vessels(33), meta: { volume_text: '500 mL' } }), uid(6)); assert.equal(s2.status, 201, JSON.stringify(s2.json));
  const m2 = (await db.owner.query("SELECT medium_id, volume_text, apparatus, rpm_text, method FROM medium WHERE compile_id=$1 AND code='6,8'", [id])).rows[0];
  assert.deepEqual([m2.volume_text, m2.apparatus, m2.rpm_text, m2.method], ['500 mL', 'Apparatus 2', '50 rpm', 'HPLC metode uji A']);
  const au = (await db.owner.query("SELECT e.action, e.reason, c.field_name, c.old_value, c.new_value FROM audit_event e JOIN audit_change c USING (event_id) WHERE e.entity_type='medium' AND e.entity_id=$1", [m2.medium_id])).rows;
  assert.deepEqual(au.map((x) => [x.action, x.field_name, x.old_value, x.new_value]), [['medium_update', 'volume_text', '900 mL', '500 mL']]);
  // teks tak valid ditolak; opsi combobox memuat nilai yang sudah ada
  const bad = await W.post(`/api/products/${id}/runs/preview`, body({ batch: 'X', meta: { method: 'a\tb' } })); assert.equal(bad.status, 400); assert.match(JSON.stringify(bad.json), /metode analisis/);
  const info = (await W.get(`/api/products/${id}`)).json; assert.ok(info.options.volume.includes('500 mL')); assert.ok(info.options.apparatus.includes('Apparatus 2 \u00b7 50 rpm')); assert.ok(info.options.method.includes('HPLC metode uji A'));
});

test('G2 Kelola > Ubah > Peran: data lama yang tampil sebagai pembanding dapat dikoreksi; run yang terikat perbandingan ditolak jelas; jejak tercatat', async () => {
  const s = await save(body({ batch: 'LAMA-1', vessels: vessels(35) }), uid(7)); assert.equal(s.status, 201);
  const rid = s.json.run_id;
  await db.owner.query('UPDATE run SET role_declared=NULL WHERE run_id=$1', [rid]);   // meniru data lama (sebelum F26): tanpa peran tercatat
  let d = await dash(); assert.ok(d.comp_order.includes('LAMA-1'), 'data lama tanpa peran tercatat tetap terbaca seperti sebelumnya (bug label)');
  const p = await W.patch(`/api/runs/${rid}`, { role: 'uji' }); assert.equal(p.status, 200, JSON.stringify(p.json)); assert.deepEqual(p.json.changed, ['role']);
  d = await dash(); assert.ok(!d.comp_order.includes('LAMA-1')); assert.equal(d.runs.find((r) => r.key === 'LAMA-1').comp, false);
  const audit = (await W.get(`/api/runs/${rid}/audit`)).json.events.at(-1); assert.equal(audit.action, 'run_update'); assert.deepEqual(audit.changes.map((c) => [c.field, c.new]), [['role', 'uji']]);
  const refId = (await db.owner.query("SELECT r.run_id FROM run r JOIN batch b USING (batch_id) WHERE b.batch_no='REF-1' AND r.medium_id IN (SELECT medium_id FROM medium WHERE code='1,2') AND r.compile_id=$1", [id])).rows[0].run_id;
  const bad = await W.patch(`/api/runs/${refId}`, { role: 'pembanding' }); assert.equal(bad.status, 200);   // sudah pembanding: tanpa perubahan
  const used = await W.patch(`/api/runs/${refId}`, { role: 'uji' }); assert.equal(used.status, 400); assert.match(JSON.stringify(used.json), /ditentukan oleh perbandingan/);
  assert.equal((await W.patch(`/api/runs/${rid}`, { role: 'x' })).status, 400);
});

test('M1 migrasi 0008 menambah saja dan bisa mundur pada salinan; sidik jari terpasang cocok', async () => {
  const col = (await db.owner.query("SELECT is_nullable, data_type FROM information_schema.columns WHERE table_name='run' AND column_name='role_declared'")).rows[0];
  assert.deepEqual(col, { is_nullable: 'YES', data_type: 'text' });
  const down = readFileSync(join(REPO, 'db', 'down', '0008_down.sql'), 'utf8'); assert.match(down, /DROP COLUMN IF EXISTS role_declared/); assert.doesNotMatch(readFileSync(join(REPO, 'db', 'migrations', '0008_f26_peran_run.sql'), 'utf8'), /DROP|DELETE|TRUNCATE/i);
  const before = (await db.owner.query('SELECT count(*)::int AS n FROM run')).rows[0].n;
  await db.owner.query(down);
  assert.equal((await db.owner.query("SELECT 1 FROM information_schema.columns WHERE table_name='run' AND column_name='role_declared'")).rowCount, 0);
  assert.equal((await db.owner.query('SELECT count(*)::int AS n FROM run')).rows[0].n, before, 'data run utuh setelah mundur');
  assert.equal((await db.owner.query('SELECT 1 FROM schema_migration WHERE version=8')).rowCount, 0);
});
