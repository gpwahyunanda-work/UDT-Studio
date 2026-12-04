// F27 (UI nyata lewat Chrome agen, CDP 9222): kolom Status Approval, dialog Kelola (andev), tampilan baca (formdev, pembaca), menu per peran, cetak.
// Bukti tangkapan layar ke evidence/f27/ bila UDT_F27_EVID diset. Bila Chrome agen tidak aktif, uji ini dilewati (dilaporkan, bukan gagal).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createTestDb, APP_PW } from './helpers/db.js';
import { loginAs } from './helpers/http.js';
import { REPO } from './helpers/fixtures.js';
import { openTab } from '../scripts/f14_visual.mjs';

const CDP = 'http://localhost:9222';
const cdpUp = async () => { try { return (await fetch(CDP + '/json/version', { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; } };
const EVID = process.env.UDT_F27_EVID || '';
let db, A, srv, base, tab, pid;
const sid = {};
const T = [5, 10, 15, 20, 30, 45, 60];
const run = (batch, off) => ({ medium: '6,8', batch, variant: '', test_date: '2026-12-01', timepoints: T, vessels: [1, 2, 3].map((v) => ({ no: v, values: T.map((_, i) => 40 + i * 8 + v + off) })), meta: { volume_text: '900 ml', apparatus_text: 'Apparatus 2 \u00b7 50 rpm', method: 'HPLC A' } });
before(async () => {
  if (!(await cdpUp())) return;
  db = await createTestDb('f27ui'); A = await loginAs('Admin F27 UI', 'admin', '10.27.5.1');
  pid = (await A.post('/api/products', { product_name: 'Uiapprove', strength: '5 mg', dosage_form: 'Tablet' })).json.compile_id;
  for (const [i, b] of ['AP-1', 'AP-2'].entries()) { const s = await A.post(`/api/products/${pid}/runs`, { push_id: `00000000-0000-4000-a000-00000000000${i + 1}`, ...run(b, i) }); assert.equal(s.status, 201, JSON.stringify(s.json)); }
  await loginAs('Andev UI', 'andev', '10.27.5.2'); await loginAs('Formdev UI', 'formdev', '10.27.5.3'); await loginAs('Pembaca UI', 'pembaca', '10.27.5.4');
  const port = 19090 + Math.floor(Math.random() * 9); base = `http://127.0.0.1:${port}`;
  const u = new URL(db.ownerUrl); const url = `${u.protocol}//udt_app:${APP_PW}@${u.host}/${db.name}`;
  srv = spawn(process.execPath, ['server/node-server.mjs', String(port)], { cwd: REPO, env: { ...process.env, DATABASE_URL: url, SESSION_SECRET: process.env.SESSION_SECRET, APP_ENV: 'dev' }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch { await new Promise((x) => setTimeout(x, 150)); } }
  for (const [k, name] of [['admin', 'Admin F27 UI'], ['andev', 'Andev UI'], ['formdev', 'Formdev UI'], ['pembaca', 'Pembaca UI']]) {
    const email = name.toLowerCase().replace(/[^a-z0-9]+/g, '.') + '@uji.test';
    const lr = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ identity: email, password: 'kata-sandi-uji-tim' }) });
    assert.equal(lr.status, 200, k); sid[k] = /udt_session=([^;]+)/.exec(lr.headers.get('set-cookie'))[1];
  }
  tab = await openTab(); await tab.send('Page.enable'); await tab.send('Network.enable');
  await tab.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1000, deviceScaleFactor: 1, mobile: false });
});
after(async () => { try { if (tab) await tab.close(); } catch { /* */ } if (srv) srv.kill(); if (db) await db.drop(); });
const skipMsg = 'Chrome agen (CDP 9222) tidak aktif';
const as = async (role, path = `/compiler?p=${pid}#dashboard`, ready = "document.querySelectorAll('#matrix .rw').length > 2") => {
  await tab.send('Page.navigate', { url: 'about:blank' }); await tab.sleep(150);
  await tab.send('Network.clearBrowserCookies'); await tab.send('Network.setCookie', { name: 'udt_session', value: sid[role], url: base, httpOnly: true });
  await tab.goto(base + path, ready); await tab.sleep(700);
};
const shot = async (name) => { if (!EVID) return; mkdirSync(EVID, { recursive: true }); const s = await tab.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(EVID, name), Buffer.from(s.data, 'base64')); };
const badges = () => tab.ev("[...document.querySelectorAll('#matrix .rw:not(.hd):not(.pin) .apb')].map((e) => e.textContent)");

test('UI andev: kolom Status Approval di kanan Aksi; Belum diverifikasi -> Terverifikasi -> Disetujui lewat dialog Kelola; riwayat tampil; nama pejabat wajib', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await as('andev');
  const heads = await tab.ev("[...document.querySelectorAll('#matrix .rw.hd > *')].map((e) => e.textContent.trim())");
  assert.deepEqual(heads.slice(-2), ['Aksi', 'Status Approval']);
  assert.deepEqual(await badges(), ['Belum diverifikasi', 'Belum diverifikasi']);
  assert.equal(await tab.ev("document.querySelectorAll('#matrix [data-appr]').length"), 2);
  await shot('approval_kolom_andev.png');
  const open = () => tab.ev("(() => { document.querySelector('#matrix [data-appr]').click(); return !!document.querySelector('[role=dialog] #apv'); })()");
  assert.equal(await open(), true); await tab.sleep(600);
  const dlg = await tab.ev("document.querySelector('[role=dialog]').innerText");
  assert.match(dlg, /dicatat atas nama yang diketik/i); assert.match(dlg, /Verifikasi \(AD Lead Scientist\)/); assert.doesNotMatch(dlg, /Setujui \(AD Manager\)/, 'setujui hanya setelah terverifikasi'); assert.match(dlg, /Belum ada riwayat/);
  await shot('approval_dialog_awal.png');
  // nama kosong ditolak di klien
  await tab.ev("document.querySelector('[data-ap=go]').click()"); await tab.sleep(200);
  assert.match(await tab.ev("document.querySelector('[role=dialog]').innerText"), /Nama pejabat wajib diketik/);
  await tab.ev("(() => { const i = document.getElementById('ap-name'); i.value = 'Dr. Budi Santoso'; document.getElementById('ap-note').value = 'Data lengkap dan sesuai'; document.querySelector('[data-ap=go]').click(); })()"); await tab.sleep(900);
  let dt = await tab.ev("document.querySelector('[role=dialog]').innerText");
  assert.match(dt, /Terverifikasi \(AD Lead Scientist\)/); assert.match(dt, /Dr\. Budi Santoso \(AD Lead Scientist\)/); assert.match(dt, /Data lengkap dan sesuai/); assert.match(dt, /Setujui \(AD Manager\)/); assert.match(dt, /akun Andev UI/);
  await shot('approval_dialog_terverifikasi.png');
  await tab.ev("(() => { document.getElementById('ap-act').value = 'setujui'; document.getElementById('ap-name').value = 'Ibu Sari Dewi'; document.querySelector('[data-ap=go]').click(); })()"); await tab.sleep(900);
  dt = await tab.ev("document.querySelector('[role=dialog]').innerText"); assert.match(dt, /Disetujui \(AD Manager\)/); assert.match(dt, /Ibu Sari Dewi \(AD Manager\)/);
  // batal wajib catatan
  await tab.ev("(() => { document.getElementById('ap-act').value = 'batal'; document.getElementById('ap-name').value = 'Dr. Budi'; document.getElementById('ap-note').value = ''; document.querySelector('[data-ap=go]').click(); })()"); await tab.sleep(300);
  assert.match(await tab.ev("document.querySelector('[role=dialog]').innerText"), /Catatan wajib saat membatalkan/);
  await shot('approval_dialog_disetujui_riwayat.png');
  await tab.ev("document.querySelector('[role=dialog] #dlgBtns button').click()"); await tab.sleep(300);
  const b = await badges(); assert.equal(b[0], 'Disetujui (AD Manager)'); assert.equal(b[1], 'Belum diverifikasi', 'batch lain tidak ikut');
  await shot('approval_matriks_disetujui.png');
});

test('UI reset otomatis: ubah data run (Kelola > Ubah) membuat status kembali Belum diverifikasi dengan catatan "data berubah"', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await as('formdev');
  assert.equal((await badges())[0], 'Disetujui (AD Manager)', 'formdev melihat lencana');
  assert.equal(await tab.ev("document.querySelectorAll('#matrix [data-appr]').length"), 0, 'formdev tidak punya tombol approval');
  assert.ok(await tab.ev("document.querySelectorAll('#matrix [data-manage]').length") >= 2, 'formdev tetap bisa Kelola data');
  const done = (await A.get(`/api/products/${pid}/approvals`)).json.approvals[0].batch_no;   // batch yang disetujui pada uji sebelumnya
  const rid = (await A.get(`/api/compiles/${pid}/data`)).json.runs.find((x) => x.batch_no === done).run_id;
  const f = await loginAs('Formdev UI', 'formdev', '10.27.5.9'); assert.equal((await f.patch(`/api/runs/${rid}`, { note: 'koreksi catatan' })).status, 200);
  await as('formdev');
  assert.equal((await badges())[0], 'Belum diverifikasi'); assert.match(await tab.ev("document.querySelector('#matrix .apn').textContent"), /data berubah/);
  await shot('approval_reset_otomatis_formdev.png');
});

test('UI peran: formdev dan pembaca tanpa menu Studio/Architecture; Studio dan Architecture 403; admin melihat semua; approval read-only', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  const side = () => tab.ev("[...document.querySelectorAll('#udtSideNav a')].map((a) => a.getAttribute('href'))");
  await as('formdev'); assert.deepEqual(await side(), ['/', '/compiler', '/record']); await shot('menu_formdev.png');
  await as('pembaca'); assert.deepEqual(await side(), ['/', '/compiler', '/record']); assert.equal(await tab.ev("document.querySelectorAll('#matrix [data-appr]').length"), 0);
  await as('andev'); assert.deepEqual(await side(), ['/', '/studio', '/compiler', '/record']); await shot('menu_andev.png');
  await as('admin'); assert.deepEqual(await side(), ['/', '/studio', '/compiler', '/record', '/architecture', '/compiler#users']); await shot('menu_admin.png');
  for (const role of ['formdev', 'pembaca']) for (const p of ['/studio', '/architecture']) { const r = await fetch(base + p, { headers: { cookie: 'udt_session=' + sid[role] } }); assert.equal(r.status, 403, `${role} ${p}`); }
  const ok = await fetch(base + '/studio', { headers: { cookie: 'udt_session=' + sid.andev } }); assert.equal(ok.status, 200);
  await tab.send('Network.clearBrowserCookies'); await tab.send('Network.setCookie', { name: 'udt_session', value: sid.formdev, url: base, httpOnly: true });
  await tab.goto(base + '/studio', "document.body && document.body.innerText.length > 5"); await tab.sleep(300);
  assert.match(await tab.ev('document.body.innerText'), /Studio hanya untuk akun Andev/); await shot('studio_ditolak_formdev.png');
});

test('UI admin: boleh membatalkan dengan catatan, tidak boleh verifikasi/setujui; lencana ikut tampil saat cetak (media print)', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await as('andev');
  await tab.ev("document.querySelector('#matrix [data-appr]').click()"); await tab.sleep(500);
  await tab.ev("(() => { document.getElementById('ap-name').value = 'Dr. Budi'; document.querySelector('[data-ap=go]').click(); })()"); await tab.sleep(800);
  await tab.ev("document.querySelector('[role=dialog] #dlgBtns button').click()"); await tab.sleep(200);
  await as('admin');
  await tab.ev("document.querySelector('#matrix [data-appr]').click()"); await tab.sleep(600);
  const opts = await tab.ev("[...document.querySelectorAll('#ap-act option')].map((o) => o.value)"); assert.deepEqual(opts, ['batal']);
  await tab.ev("(() => { document.getElementById('ap-name').value = 'Pak Admin'; document.getElementById('ap-note').value = 'Salah batch'; document.querySelector('[data-ap=go]').click(); })()"); await tab.sleep(900);
  assert.match(await tab.ev("document.querySelector('[role=dialog]').innerText"), /Salah batch/); await tab.ev("document.querySelector('[role=dialog] #dlgBtns button').click()"); await tab.sleep(200);
  assert.equal((await badges())[0], 'Belum diverifikasi');
  await tab.send('Emulation.setEmulatedMedia', { media: 'print' }); await tab.sleep(300);
  const pr = await tab.ev("(() => { const e = document.querySelector('#matrix .rw:not(.hd):not(.pin) .apb'); const b = document.querySelector('#matrix [data-appr]'); return { badge: !!e && e.getBoundingClientRect().width > 0, btn: !!b && getComputedStyle(b).display !== 'none' }; })()");
  assert.equal(pr.badge, true, 'lencana tampil saat cetak'); assert.equal(pr.btn, false, 'tombol Kelola tidak ikut cetak');
  await shot('approval_cetak.png'); await tab.send('Emulation.setEmulatedMedia', { media: '' });
});
