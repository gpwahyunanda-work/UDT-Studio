// F27: peran andev/formdev, hak halaman, status approval per batch (+ reset otomatis + riwayat), migrasi 0009/0010 maju-mundur, 3 akun bersama tetap bisa masuk. [LAPTOP]
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { coherentF2 } from './helpers/f2.js';
import { createTestDb, ADMIN } from './helpers/db.js';
import { Client, loginAs, loggedIn, readerLoggedIn, adminLoggedIn, formdevLoggedIn } from './helpers/http.js';
import { REPO } from './helpers/fixtures.js';
import { tx, query } from '../server/db.js';
import { upsertSharedAccount } from '../server/accounts.js';
import { migrate } from '../db/migrate.mjs';

let db, AND, FD, RD, ADM, cid;
const UUID = () => crypto.randomUUID();
const pkg = (compile_id) => coherentF2({
  compile_id, mediums: [{ code: '6,8', full_name: 'Buffer Phosphate pH 6,8' }],
  runs: [
    { key: 'ref', medium_code: '6,8', brand_name: 'Ezero 20 mg', batch_no: 'B1', role: 'reference', variant: '', test_date: '2026-02-01', timepoints: [5, 10, 15], values: [{ no: 1, values: [30, 50, 70] }, { no: 2, values: [32, 52, 72] }, { no: 3, values: [31, 51, 71] }] },
    { key: 'uji', medium_code: '6,8', brand_name: 'Vastrol 20 mg', batch_no: 'F100', role: 'uji', variant: '', test_date: '2026-03-01', timepoints: [5, 10, 15], values: [{ no: 1, values: [20, 40, 60] }, { no: 2, values: [22, 42, 62] }, { no: 3, values: [21, 41, 61] }] },
  ],
  comparisons: [{ testKey: 'uji', refKey: 'ref', total_sq: 300, n_points: 3, f2: 56.1, conclusion_code: 'similar', conclusion_printed: '50 – 100: Similar', points: [{ seq: 1, sq_diff: 100 }, { seq: 2, sq_diff: 100 }, { seq: 3, sq_diff: 100 }] }],
});
before(async () => {
  db = await createTestDb('f27');
  AND = await loggedIn('Andev F27', '10.27.0.1'); FD = await formdevLoggedIn('10.27.0.2'); RD = await readerLoggedIn('10.27.0.3'); ADM = await adminLoggedIn('10.27.0.4');
  cid = (await AND.post('/api/compiles', { product_name: 'Vastrol', strength: '20 mg', dosage_form: 'Tablet', project_code: 'SKU-F27' })).json.compile_id;
  const c = await AND.post('/api/ingest/commit', { push_id: UUID(), decisions: {}, package: pkg(cid) }); assert.equal(c.status, 201, JSON.stringify(c.json));
});
after(async () => { await db.drop(); });
const runId = async (batch) => (await AND.get(`/api/compiles/${cid}/data`)).json.runs.find((x) => x.batch_no === batch).run_id;
const ap = (c, body) => c.post(`/api/products/${cid}/approvals`, body);
const list = async (c = AND) => (await c.get(`/api/products/${cid}/approvals`)).json.approvals;
const hist = async (batch = 'F100', variant = '') => (await AND.get(`/api/products/${cid}/approvals/history?batch=${batch}&variant=${variant}`)).json;
const statusOf = async (batch = 'F100') => (await list()).find((x) => x.batch_no === batch)?.status || 'belum';

// ---------------- 1. peran dan hak ----------------
test('Formdev: Compiler penuh (tambah produk, pratinjau, ubah, hapus) tetapi Studio, ingest, dan POST /api/compiles = 403', async () => {
  assert.equal((await FD.post('/api/ingest/preview', pkg(cid))).status, 403);
  assert.equal((await FD.post('/api/ingest/commit', { push_id: UUID(), package: pkg(cid) })).status, 403);
  assert.equal((await FD.post('/api/compiles', { product_name: 'X', strength: '1 mg', dosage_form: 'Tablet' })).status, 403);
  assert.equal((await FD.get('/studio')).status, 403); assert.equal((await FD.get('/studio-app')).status, 403);
  const np = await FD.post('/api/products', { product_name: 'Produk Formdev', strength: '5 mg', dosage_form: 'Tablet' }); assert.equal(np.status, 201, JSON.stringify(np.json));
  assert.notEqual((await FD.post(`/api/products/${cid}/runs/preview`, {})).status, 403);
  const rid = await runId('F100');
  assert.equal((await FD.patch(`/api/runs/${rid}`, { note: 'formdev boleh' })).status, 200);
  assert.equal((await FD.get('/api/me')).json.role, 'formdev');
});
test('Andev: Studio dan ingest boleh; pembaca: Studio 403 tetapi Compiler dibaca; admin: semua', async () => {
  assert.equal((await AND.get('/studio')).status, 200); assert.equal((await AND.get('/studio-app')).status, 200);
  assert.equal((await ADM.get('/studio')).status, 200);
  assert.equal((await RD.get('/studio')).status, 403);
  assert.equal((await RD.get('/api/products')).status, 200); assert.equal((await RD.get(`/api/products/${cid}/dashboard`)).status, 200);
  assert.equal((await AND.post('/api/ingest/preview', pkg(cid))).status, 200);
});
test('Hak halaman: Architecture hanya admin (halaman, berkas, erd-relasi); Record dibaca semua peran, ubah master hanya admin; menu disembunyikan', async () => {
  for (const [n, c] of [['formdev', FD], ['andev', AND], ['pembaca', RD]]) {
    for (const p of ['/architecture', '/architecture/erd-relasi', '/architecture/architecture-analis.html', '/architecture/index.json']) assert.equal((await c.get(p)).status, 403, `${n} ${p}`);
  }
  assert.equal((await ADM.get('/architecture')).status, 200); assert.equal((await ADM.get('/architecture/erd-relasi')).status, 200);
  for (const c of [FD, AND, RD, ADM]) { assert.equal((await c.get('/record')).status, 200); assert.equal((await c.get('/api/record/tables')).status, 200); assert.equal((await c.get('/api/record/tables/compile')).status, 200); }
  for (const [n, c] of [['formdev', FD], ['andev', AND], ['pembaca', RD]]) {
    assert.equal((await c.post('/api/record/tables/compile/rows', {})).status, 403, n);
    assert.equal((await c.patch('/api/record/tables/compile/rows/1', {})).status, 403, n);
    assert.equal((await c.post('/api/record/tables/run/rows/1/delete', {})).status, 403, n);
  }
  assert.notEqual((await ADM.patch('/api/record/tables/compile/rows/1', {})).status, 403);
  const menu = async (c) => (await c.get('/compiler')).text;
  const m = { fd: await menu(FD), an: await menu(AND), ad: await menu(ADM), rd: await menu(RD) };
  assert.doesNotMatch(m.fd, /href="\/studio"/); assert.doesNotMatch(m.fd, /href="\/architecture"/); assert.match(m.fd, /href="\/compiler"/); assert.match(m.fd, /href="\/record"/);
  assert.match(m.an, /href="\/studio"/); assert.doesNotMatch(m.an, /href="\/architecture"/);
  assert.match(m.ad, /href="\/studio"/); assert.match(m.ad, /href="\/architecture"/); assert.match(m.ad, /compiler#users/);
  assert.doesNotMatch(m.rd, /href="\/studio"/); assert.doesNotMatch(m.rd, /href="\/architecture"/); assert.doesNotMatch(m.an, /compiler#users/);
  const home = (await FD.get('/')).text; assert.doesNotMatch(home, /href="\/studio"/); assert.doesNotMatch(home, /href="\/architecture"/);
});
test('Rate limit login tetap: 5 salah per (akun, IP) = diblokir, termasuk kata sandi benar', async () => {
  const em = (await FD.get('/api/me')).json.email, c = new Client('10.27.9.9');
  for (let i = 0; i < 5; i++) assert.equal((await c.post('/api/auth/login', { email: em, password: 'salah-' + i })).status, 401);
  assert.equal((await c.post('/api/auth/login', { email: em, password: 'kata-sandi-uji-tim' })).status, 401);
});
test('UI memuat kolom Status Approval, tiga kondisi, keterangan nama diketik', async () => {
  const app = readFileSync(join(REPO, 'compiler', 'app.js'), 'utf8');
  assert.match(app, /Status Approval/); assert.match(app, /Belum diverifikasi/); assert.match(app, /Terverifikasi \(AD Lead Scientist\)/); assert.match(app, /Disetujui \(AD Manager\)/); assert.match(app, /dicatat atas nama yang diketik/i);
  assert.match(app, /data-appr/); assert.match(app, /canAppr\(\)/);
});

// ---------------- 2. approval ----------------
test('Approval: alur lengkap, aturan transisi, peran, validasi, riwayat', async () => {
  assert.deepEqual(await list(), []); assert.equal((await list(RD)).length, 0);
  assert.equal((await ap(FD, { batch: 'F100', variant: '', action: 'verifikasi', officer_name: 'Dr. Budi' })).status, 403);
  assert.equal((await ap(RD, { batch: 'F100', variant: '', action: 'verifikasi', officer_name: 'Dr. Budi' })).status, 403);
  assert.equal((await FD.get(`/api/products/${cid}/approvals/history?batch=F100`)).status, 403);
  assert.equal((await ap(AND, { batch: 'F100', action: 'setujui', officer_name: 'Ibu Sari' })).status, 409, 'setujui hanya setelah terverifikasi');
  assert.equal((await ap(AND, { batch: 'F100', action: 'verifikasi' })).status, 400, 'nama pejabat wajib');
  assert.equal((await ap(AND, { batch: 'F100', action: 'verifikasi', officer_name: ' ' })).status, 400);
  assert.equal((await ap(AND, { batch: 'F100', action: 'terbang', officer_name: 'Dr. Budi' })).status, 400);
  assert.equal((await ap(AND, { batch: 'TIDAKADA', action: 'verifikasi', officer_name: 'Dr. Budi' })).status, 404);
  assert.equal((await ap(AND, { batch: 'F100', action: 'batal', officer_name: 'Dr. Budi', note: 'x' })).status, 409, 'belum ada yang dibatalkan');
  const v = await ap(AND, { batch: 'F100', variant: '', action: 'verifikasi', officer_name: 'Dr. Budi', note: 'data lengkap' }); assert.equal(v.status, 200, JSON.stringify(v.json)); assert.equal(v.json.status, 'terverifikasi');
  assert.equal((await ap(AND, { batch: 'F100', action: 'verifikasi', officer_name: 'Dr. Budi' })).status, 409);
  assert.equal((await ap(ADM, { batch: 'F100', action: 'setujui', officer_name: 'Admin' })).status, 403, 'admin hanya membatalkan');
  const s = await ap(AND, { batch: 'F100', action: 'setujui', officer_name: 'Ibu Sari' }); assert.equal(s.json.status, 'disetujui');
  const a = (await list(FD)).find((x) => x.batch_no === 'F100'); assert.equal(a.status, 'disetujui'); assert.equal(a.officer_title, 'AD Manager'); assert.equal(a.officer_name, 'Ibu Sari');
  assert.equal((await ap(AND, { batch: 'F100', action: 'batal', officer_name: 'Dr. Budi', note: '  ' })).status, 400, 'batal wajib catatan');
  const b = await ap(ADM, { batch: 'F100', action: 'batal', officer_name: 'Pak Admin', note: 'salah batch' }); assert.equal(b.status, 200); assert.equal(b.json.status, 'belum');
  const l = (await list(RD)).find((x) => x.batch_no === 'F100'); assert.equal(l.status, 'belum'); assert.equal(l.last_note, 'salah batch');
  const h = await hist(); assert.equal(h.status, 'belum');
  assert.deepEqual(h.history.map((x) => [x.action, x.to_status]), [['batal', 'belum'], ['setujui', 'disetujui'], ['verifikasi', 'terverifikasi']]);
  assert.equal(h.history[2].officer_title, 'AD Lead Scientist'); assert.equal(h.history[2].officer_name, 'Dr. Budi'); assert.equal(h.history[2].note, 'data lengkap'); assert.equal(h.history[0].account, 'Admin Uji'); assert.equal(h.history[1].account, 'Andev F27');
  assert.match(h.history[0].at, /^\d{4}-\d\d-\d\dT/);
  // tidak ada kolom terlarang di respons
  const all = JSON.stringify([await list(AND), h, v.json]); assert.doesNotMatch(all, /user_id|password|hash|approval_id|actor|token|ip_hash/i);
  // batch lain (B1) tidak ikut
  assert.equal(await statusOf('B1'), 'belum');
});
test('Reset otomatis: ubah/hapus/pulihkan/ubah varian/timpa data run SESUDAH verifikasi = kembali Belum diverifikasi + catatan "data berubah"; riwayat tetap', async () => {
  const verify = async (batch = 'F100', variant = '') => { assert.equal((await ap(AND, { batch, variant, action: 'verifikasi', officer_name: 'Dr. Budi' })).status, 200); assert.equal(await statusOf(batch), 'terverifikasi'); };
  const rid = await runId('F100');
  await verify();
  assert.equal((await FD.patch(`/api/runs/${rid}`, { note: 'diubah setelah verifikasi' })).status, 200);
  assert.equal(await statusOf(), 'belum');
  let h = (await hist()).history; assert.equal(h[0].action, 'reset_otomatis'); assert.equal(h[0].note, 'data berubah'); assert.equal(h[0].officer_name, null); assert.equal(h[0].account, null); assert.equal(h[0].from_status, 'terverifikasi');
  assert.ok(h.length >= 5, 'riwayat lama tetap ada');
  // perubahan tanpa isi baru (no-op) tidak mereset
  await verify(); assert.equal((await FD.patch(`/api/runs/${rid}`, { note: 'diubah setelah verifikasi' })).status, 200); assert.equal(await statusOf(), 'terverifikasi', 'tidak ada perubahan nyata');
  // setujui lalu hapus
  assert.equal((await ap(AND, { batch: 'F100', action: 'setujui', officer_name: 'Ibu Sari' })).status, 200);
  assert.equal((await FD.post(`/api/runs/${rid}/delete`, { confirm: true, reason: 'uji' })).status, 200);
  assert.equal(await statusOf(), 'belum'); h = (await hist()).history; assert.equal(h[0].from_status, 'disetujui');
  assert.equal((await FD.post(`/api/runs/${rid}/restore`, { reason: 'uji' })).status, 200); assert.equal(await statusOf(), 'belum');
  // ubah varian: kunci lama direset
  await verify(); assert.equal((await FD.patch(`/api/runs/${rid}`, { variant: 'V2' })).status, 200); assert.equal(await statusOf(), 'belum');
  assert.equal((await FD.patch(`/api/runs/${rid}`, { variant: '' })).status, 200);
  // timpa lewat ingest (Studio)
  await verify(); const changed = pkg(cid); changed.runs[1].values[0].values = [25, 45, 65]; coherentF2(changed);
  const t = await AND.post('/api/ingest/commit', { push_id: UUID(), decisions: { uji: 'timpa' }, package: changed }); assert.equal(t.status, 201, JSON.stringify(t.json));
  assert.equal(await statusOf(), 'belum'); assert.equal((await hist()).history[0].action, 'reset_otomatis');
  // batch lain tidak ikut tereset
  await verify('B1'); assert.equal((await FD.patch(`/api/runs/${await runId('F100')}`, { note: 'x lagi' })).status, 200); assert.equal(await statusOf('B1'), 'terverifikasi');
});
test('Basis data: riwayat append-only (juga pemilik), peran aplikasi tanpa DELETE dan hanya INSERT/SELECT + UPDATE(status,status_at)', async () => {
  await assert.rejects(db.owner.query("UPDATE batch_approval_history SET note='x'"), /hanya boleh ditambah/);
  await assert.rejects(db.owner.query('DELETE FROM batch_approval_history'), /hanya boleh ditambah/);
  await assert.rejects(db.app.query('DELETE FROM batch_approval'), /permission denied/); await assert.rejects(db.app.query("UPDATE batch_approval_history SET note='x'"), /permission denied/);
  await assert.rejects(db.app.query("UPDATE batch_approval SET batch_no='z'"), /permission denied/);
  const pr = (await db.owner.query("SELECT table_name, privilege_type FROM information_schema.table_privileges WHERE grantee='udt_app' AND table_name IN ('batch_approval','batch_approval_history') ORDER BY 1,2")).rows.map((x) => `${x.table_name}:${x.privilege_type}`);
  assert.deepEqual(pr, ['batch_approval:INSERT', 'batch_approval:SELECT', 'batch_approval_history:INSERT', 'batch_approval_history:SELECT']);
  const cols = (await db.owner.query("SELECT column_name FROM information_schema.column_privileges WHERE grantee='udt_app' AND table_name='batch_approval' AND privilege_type='UPDATE' ORDER BY 1")).rows.map((x) => x.column_name); assert.deepEqual(cols, ['status', 'status_at']);
  await assert.rejects(db.owner.query("INSERT INTO batch_approval_history(approval_id,action,from_status,to_status,officer_name,actor_user_id) SELECT approval_id,'batal','disetujui','belum','X',NULL FROM batch_approval LIMIT 1"));
});

// ---------------- 3. migrasi 0009/0010 maju-mundur + 3 akun bersama ----------------
test('Migrasi 0010 dan 0009: mundur (data run utuh, peran kembali penulis) lalu maju lagi; 3 akun bersama tetap bisa masuk; akun lain tidak disentuh', async () => {
  const PW = { f: 'sandi-formdev-uji-1', a: 'sandi-andev-uji-2', d: 'sandi-admin-uji-3' };
  await tx(async (c) => {
    await upsertSharedAccount(c, { email: 'formdev@pharos.test', username: 'form.dev', displayName: 'Formdev', password: PW.f, role: 'formdev' });
    await upsertSharedAccount(c, { email: 'andev@pharos.test', username: 'an.dev', displayName: 'Andev', password: PW.a, role: 'andev' });
    await upsertSharedAccount(c, { email: 'admin@pharos.test', username: 'adm.in', displayName: 'Admin', password: PW.d, role: 'admin' });
  });
  const runs0 = (await db.owner.query('SELECT count(*)::int n FROM run')).rows[0].n;
  const sql = (f) => readFileSync(join(REPO, 'db', 'down', f), 'utf8');
  await db.owner.query(sql('0011_down.sql')); await db.owner.query(sql('0010_down.sql')); await db.owner.query(sql('0009_down.sql'));   // F29: 0011 dibatalkan dulu
  assert.equal((await db.owner.query("SELECT to_regclass('public.batch_approval') AS t")).rows[0].t, null);
  assert.deepEqual((await db.owner.query("SELECT display_name, role FROM app_user WHERE NOT is_system AND display_name IN ('Formdev','Andev','Admin') ORDER BY 1")).rows.map((x) => `${x.display_name}:${x.role}`), ['Admin:admin', 'Andev:penulis', 'Formdev:penulis']);
  assert.equal((await db.owner.query('SELECT max(version)::int v FROM schema_migration')).rows[0].v, 8);
  assert.equal((await db.owner.query('SELECT count(*)::int n FROM run')).rows[0].n, runs0, 'data run utuh setelah mundur');
  // akun lain (peran penulis lama) tidak disentuh oleh maju
  await db.owner.query("INSERT INTO analyst(name) VALUES ('Orang Lama') ON CONFLICT DO NOTHING");
  await db.owner.query("INSERT INTO app_user(email,display_name,role,password_hash,analyst_id) SELECT 'lama@x.id','Orang Lama','penulis','!x',analyst_id FROM analyst WHERE name='Orang Lama'");
  // masuk bekerja pada skema 0008 (peran penulis lama = hak formdev)
  const pre = new Client('10.27.7.1'); assert.equal((await pre.post('/api/auth/login', { identity: 'form.dev', password: PW.f })).status, 200); assert.equal((await pre.get('/api/me')).json.role, 'penulis');
  assert.deepEqual((await migrate(db.ownerUrl)).applied, ['0009_f27_peran.sql', '0010_f27_approval.sql', '0011_f29_hapus_produk.sql']);
  assert.deepEqual((await migrate(db.ownerUrl)).applied, [], 'dapat diulang');
  const roles = Object.fromEntries((await db.owner.query("SELECT display_name, role FROM app_user WHERE NOT is_system")).rows.map((x) => [x.display_name, x.role]));
  assert.equal(roles.Formdev, 'formdev'); assert.equal(roles.Andev, 'andev'); assert.equal(roles.Admin, 'admin'); assert.equal(roles['Orang Lama'], 'penulis');
  for (const [id, pw, role] of [['form.dev', PW.f, 'formdev'], ['an.dev', PW.a, 'andev'], ['adm.in', PW.d, 'admin'], ['formdev@pharos.test', PW.f, 'formdev']]) {
    const c = new Client('10.27.7.' + (10 + role.length)); const l = await c.post('/api/auth/login', { identity: id, password: pw });
    assert.equal(l.status, 200, id); assert.equal(l.json.role, role); assert.equal((await c.get('/api/me')).json.role, role);
  }
  const old = new Client('10.27.7.40'); assert.equal((await old.post('/api/auth/login', { identity: 'lama@x.id', password: 'x' })).status, 401);   // akun penulis lama tanpa kata sandi: tetap tak bisa masuk, tidak error
  assert.equal((await db.owner.query('SELECT count(*)::int n FROM run')).rows[0].n, runs0);
  await assert.rejects(db.owner.query("UPDATE app_user SET role='raja' WHERE display_name='Admin'"), /app_user_role_check/);
  // setelah maju lagi, approval berfungsi pada tabel baru
  const nw = await loginAs('Andev Baru', 'andev', '10.27.7.50'); assert.equal((await nw.get(`/api/products/${cid}/approvals`)).status, 200);
});
