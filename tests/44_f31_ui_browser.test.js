// F31 (UI nyata lewat Chrome agen, CDP 9222): peringatan 8 titik waktu di menu Unduh hasil SEBELUM mengunduh (A), peringatan approval di dialog simpan pembanding (B),
// tempel Excel: spasi di tengah angka ditandai, '17%' diterima (C). Bukti tangkapan layar ke evidence/f31/ bila UDT_F31_EVID diset. Bila Chrome agen tidak aktif, uji dilewati.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createTestDb, APP_PW, TEST_PASSWORD } from './helpers/db.js';
import { loginAs } from './helpers/http.js';
import { REPO } from './helpers/fixtures.js';
import { openTab } from '../scripts/f14_visual.mjs';

const CDP = 'http://localhost:9222';
const cdpUp = async () => { try { return (await fetch(CDP + '/json/version', { signal: AbortSignal.timeout(1500) })).ok; } catch { return false; } };
const EVID = process.env.UDT_F31_EVID || '';
let db, A, AND, srv, base, tab, P = {};
const T7 = [5, 10, 15, 20, 30, 45, 60], T8 = [...T7, 90];
const vs = (T, b) => [1, 2, 3].map((v) => ({ no: v, values: T.map((t) => Math.min(100, Math.round(b + t * 0.9) + v)) }));
const uid = (n) => `00000000-0000-4000-d000-${String(n).padStart(12, '0')}`;
let nU = 0;
const run = (id, T, o) => A.post(`/api/products/${id}/runs`, { push_id: uid(++nU), medium: '4,5', variant: '', test_date: '2026-12-01', timepoints: T, kind: 'uji', batch: 'U-1', vessels: vs(T, 22), meta: { volume_text: '900 ml', apparatus_text: 'Apparatus 2 \u00b7 50 rpm', method: 'HPLC A' }, ...o });
async function mk(name, T, batches = ['U-1', 'U-2']) {
  const r = await A.post('/api/products', { product_name: name, strength: '10 mg', dosage_form: 'Tablet' }); assert.equal(r.status, 201, JSON.stringify(r.json)); const id = r.json.compile_id;
  const o = await run(id, T, { kind: 'pembanding', brand: 'Zeta', batch: 'REF-1', vessels: vs(T, 25) }); assert.equal(o.status, 201, JSON.stringify(o.json));
  for (const [i, b] of batches.entries()) { const x = await run(id, T, { batch: b, vessels: vs(T, 22 + i * 3) }); assert.equal(x.status, 201, JSON.stringify(x.json)); }
  return id;
}
before(async () => {
  if (!(await cdpUp())) return;
  db = await createTestDb('f31ui'); A = await loginAs('Admin F31 UI', 'admin', '10.31.5.1'); AND = await loginAs('Andev F31 UI', 'andev', '10.31.5.2');
  P.h8 = await mk('Hanifa8', T8); P.t7 = await mk('Tujuh7', T7); P.ap = await mk('Approval', T7, ['U-1']);
  const v = await AND.post(`/api/products/${P.ap}/approvals`, { batch: 'U-1', variant: '', action: 'verifikasi', officer_name: 'Dr. Lead Uji' }); assert.equal(v.status, 200, JSON.stringify(v.json));
  const port = 19200 + Math.floor(Math.random() * 9); base = `http://127.0.0.1:${port}`;
  const u = new URL(db.ownerUrl); const url = `${u.protocol}//udt_app:${APP_PW}@${u.host}/${db.name}`;
  srv = spawn(process.execPath, ['server/node-server.mjs', String(port)], { cwd: REPO, env: { ...process.env, DATABASE_URL: url, SESSION_SECRET: process.env.SESSION_SECRET, APP_ENV: 'dev' }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch { await new Promise((x) => setTimeout(x, 150)); } }
  const lr = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ identity: A.email, password: TEST_PASSWORD }) });
  const sid = /udt_session=([^;]+)/.exec(lr.headers.get('set-cookie'))[1];
  tab = await openTab(); await tab.send('Page.enable'); await tab.send('Network.enable');
  await tab.send('Network.setCookie', { name: 'udt_session', value: sid, url: base, httpOnly: true });
  await tab.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
});
after(async () => { try { if (tab) await tab.close(); } catch { /* */ } if (srv) srv.kill(); if (db) await db.drop(); });
const skipMsg = 'Chrome agen (CDP 9222) tidak aktif';
const shot = async (name) => { if (!EVID) return; mkdirSync(EVID, { recursive: true }); const s = await tab.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); writeFileSync(join(EVID, name), Buffer.from(s.data, 'base64')); };
const openDash = async (id) => { await tab.goto(`${base}/compiler?p=${id}#dashboard`, "!!document.getElementById('dashTitle') && /\\u2014/.test(document.getElementById('dashTitle').textContent) && !!document.getElementById('matrix').children.length"); await tab.sleep(900); };
const menu = async () => { await tab.ev("(() => { const m = document.getElementById('expMenu'); if (m.style.display !== 'flex') document.getElementById('expBtn').click(); return true; })()"); await tab.sleep(200); return tab.ev("(() => { const w = document.querySelector('#expMenu .exwarn'); return w ? w.innerText : null; })()"); };

test('A peringatan 8 titik waktu: tampil di menu Unduh hasil sebelum mengunduh; produk 7 titik tanpa peringatan', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await openDash(P.t7); assert.equal(await menu(), null, 'produk 7 titik: tanpa peringatan');
  await openDash(P.h8); const w = await menu();
  assert.ok(w, 'peringatan tampil'); assert.match(w, /Report resmi hanya memuat 7 titik waktu/); assert.match(w, /pH 4,5 punya 8 titik/); assert.match(w, /hanya Calculation yang dibuat/); assert.match(w, /CATATAN\.txt/);
  assert.equal(await tab.ev("getComputedStyle(document.querySelector('#expMenu .exwarn')).display"), 'block');
  await shot('a_peringatan_8_titik.png');
});

test('B peringatan approval di dialog simpan pembanding: tampil bila ada batch terverifikasi; tidak tampil untuk produk uji atau tanpa batch terverifikasi', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  const fill = async (id, kind) => {
    await tab.goto(`${base}/compiler?p=${id}&r=${++nU}#form`, "!!document.getElementById('f-vol') && !!window.__udt"); await tab.sleep(1500);   // r= unik: paksa muat ulang halaman (formulir bersih)
    await tab.ev(`(() => { document.querySelector('[data-tab=paste]').click(); const b = document.getElementById('pasteBox'); b.value = ${JSON.stringify(['\t5\t10\t15\t20\t30\t45\t60', '1\t26\t31\t40\t45\t60\t70\t80', '2\t27\t32\t41\t46\t61\t71\t81', '3\t25\t30\t39\t44\t59\t69\t79'].join('\n'))}; document.getElementById('pasteGo').click(); return true; })()`); await tab.sleep(500);
    await tab.ev("(() => { document.querySelector('[data-tab=manual]').click(); const e = document.getElementById('f-ana'); e.value = 'Analis B Uji'; e.dispatchEvent(new Event('input', { bubbles: true })); const b = document.getElementById('f-batch'); b.value = 'REF-NEW'; b.dispatchEvent(new Event('input', { bubbles: true })); return true; })()");
    if (kind === 'pembanding') await tab.ev("(() => { document.getElementById('f-kind-pemb').click(); const b = document.getElementById('f-brand'); b.value = 'Merek Baru'; b.dispatchEvent(new Event('input', { bubbles: true })); return true; })()");
    await tab.sleep(1200);
    await tab.ev("document.getElementById('saveBtn').click(); true"); await tab.sleep(900);
    return tab.ev("(() => { const d = document.querySelector('#dlgBtns'); const root = d ? d.closest('dialog,[role=dialog]') || document.body : document.body; return { text: root.innerText, warn: (document.querySelector('.apwarn') || {}).innerText || null }; })()");
  };
  const cancel = () => tab.ev("[...document.querySelectorAll('#dlgBtns button')].find((b) => /Batal/.test(b.textContent)).click(); true");
  const r1 = await fill(P.ap, 'pembanding');
  assert.ok(r1.warn, 'peringatan tampil: ' + r1.text.slice(0, 300)); assert.match(r1.warn, /Batch U-1 sudah diverifikasi; angka f2 baru muncul setelah pembanding ini ditambahkan\. Batalkan status bila perlu diverifikasi ulang\./);
  await shot('b_peringatan_pembanding.png'); await cancel(); await tab.sleep(300);
  const r2 = await fill(P.ap, 'uji'); assert.equal(r2.warn, null, 'produk uji: tanpa peringatan approval'); await cancel(); await tab.sleep(300);
  const r3 = await fill(P.t7, 'pembanding'); assert.equal(r3.warn, null, 'tanpa batch terverifikasi: tanpa peringatan'); await cancel();
  assert.equal((await AND.get(`/api/products/${P.ap}/approvals`)).json.approvals.find((a) => a.batch_no === 'U-1').status, 'terverifikasi', 'status tidak berubah oleh dialog');
});

test('C tempel Excel: spasi di tengah angka (1 7, NBSP ribuan) ditandai dan diperingatkan, tidak diam-diam 17; 17% diterima', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await tab.goto(`${base}/compiler?p=${P.t7}#form`, "!!document.getElementById('f-vol') && !!window.__udt"); await tab.sleep(1500);
  const txt = ['\t5\t10\t15', '1\t1 7\t17%\t40', '2\t30\t1\u00a0234\t50', '3\t31\t32\t33'].join('\n');
  await tab.ev(`(() => { document.querySelector('[data-tab=paste]').click(); const b = document.getElementById('pasteBox'); b.value = ${JSON.stringify(txt)}; document.getElementById('pasteGo').click(); return true; })()`); await tab.sleep(700);
  const msg = await tab.ev("document.getElementById('pasteMsg').textContent"); assert.match(msg, /2 sel punya spasi di tengah angka/); assert.match(msg, /ditandai/);
  const cells = await tab.ev("(() => { const o = {}; document.querySelectorAll('#grid input[data-v]').forEach((e) => { if (e.value !== '') o[e.dataset.v + ',' + e.dataset.c] = [e.value, getComputedStyle(e).backgroundColor]; }); return o; })()");
  assert.equal(cells['0,1'][0], '1 7', 'tetap ditaruh apa adanya'); assert.equal(cells['1,2'][0], '1\u00a0234'); assert.equal(cells['0,2'][0], '17%', '17% ditaruh');
  assert.notEqual(cells['0,1'][1], cells['2,1'][1], 'sel "1 7" ditandai (warna beda dari sel normal)'); assert.equal(cells['1,2'][1], cells['0,1'][1], 'NBSP ditandai juga'); assert.doesNotMatch(msg, /3 sel punya spasi/, '17% tidak dihitung sebagai sel berspasi');
  await tab.sleep(900); await shot('c_tempel_spasi_ditandai.png');
  const chk = await tab.ev("document.getElementById('pvChecks') ? document.getElementById('pvChecks').innerText : document.body.innerText"); assert.match(chk, /isian bukan angka/);
});
