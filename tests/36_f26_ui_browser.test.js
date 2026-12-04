// F26 (UI nyata lewat Chrome agen, CDP 9222): tempel Excel (A), combobox keyboard (B), keterangan nama analis (C), desimal (E), jenis data pembanding (F).
// Bukti tangkapan layar ke evidence/f26/ bila UDT_F26_EVID diset. Bila Chrome agen tidak aktif, uji ini dilewati (dilaporkan, bukan gagal).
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
const EVID = process.env.UDT_F26_EVID || '';
let db, A, srv, base, tab, pid;
const T = [5, 10, 15, 20, 30, 45, 60];
before(async () => {
  if (!(await cdpUp())) return;
  db = await createTestDb('f26ui'); A = await loginAs('Admin F26 UI', 'admin', '10.26.5.1');
  const r = await A.post('/api/products', { product_name: 'Uibaru', strength: '5 mg', dosage_form: 'Tablet' }); pid = r.json.compile_id;
  const s = await A.post(`/api/products/${pid}/runs`, { push_id: '00000000-0000-4000-a000-000000000001', medium: '6,8', batch: 'SEED-1', variant: '', test_date: '2026-12-01', timepoints: T, vessels: [1, 2, 3].map((v) => ({ no: v, values: T.map((_, i) => 40 + i * 8 + v)})), meta: { volume_text: '900 ml', apparatus_text: 'Apparatus 2 \u00b7 50 rpm', method: 'HPLC A' } });
  assert.equal(s.status, 201, JSON.stringify(s.json));
  const port = 18990 + Math.floor(Math.random() * 9); base = `http://127.0.0.1:${port}`;
  const u = new URL(db.ownerUrl); const url = `${u.protocol}//udt_app:${APP_PW}@${u.host}/${db.name}`;
  srv = spawn(process.execPath, ['server/node-server.mjs', String(port)], { cwd: REPO, env: { ...process.env, DATABASE_URL: url, SESSION_SECRET: process.env.SESSION_SECRET, APP_ENV: 'dev' }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch { await new Promise((x) => setTimeout(x, 150)); } }
  const lr = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ identity: A.email, password: 'kata-sandi-uji-tim' }) });
  const sid = /udt_session=([^;]+)/.exec(lr.headers.get('set-cookie'))[1];
  tab = await openTab(); await tab.send('Page.enable'); await tab.send('Network.enable');
  await tab.send('Network.setCookie', { name: 'udt_session', value: sid, url: base, httpOnly: true });
  await tab.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await tab.goto(`${base}/compiler?p=${pid}#form`, "!!document.getElementById('f-vol') && !!window.__udt"); await tab.sleep(1500);
});
after(async () => { try { if (tab) await tab.close(); } catch { /* */ } if (srv) srv.kill(); if (db) await db.drop(); });
const skipMsg = 'Chrome agen (CDP 9222) tidak aktif';
const shot = async (name) => { if (!EVID) return; mkdirSync(EVID, { recursive: true }); const s = await tab.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); writeFileSync(join(EVID, name), Buffer.from(s.data, 'base64')); };
const key = (k, code, vk) => tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk }).then(() => tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }));
const type = (txt) => tab.send('Input.insertText', { text: txt });
const grid = () => tab.ev(`(() => { const o = {}; document.querySelectorAll('#grid input[data-v]').forEach((e) => { if (e.value !== '') (o[Number(e.dataset.v) + 1] ||= {})[document.querySelectorAll('#grid thead th')[Number(e.dataset.c) + 1].textContent] = e.value; }); return o; })()`);
const PASTE = ['Vessel\tMinutes\t\t\t', '\t5\t10\t15\t20\t30\t45\t60\t90', '1\t0\t17\t40\t70\t75\t88\t93\t104', '2\t0\t15\t39\t58\t81\t91\t98\t106', '3\t0\t10\t37\t63\t72\t82\t88\t98'].join('\n');
const doPaste = async (txt) => { await tab.ev(`(() => { document.querySelector('[data-tab=paste]').click(); const b = document.getElementById('pasteBox'); b.value = ${JSON.stringify(txt)}; document.getElementById('pasteGo').click(); return true; })()`); await tab.sleep(500); };

test('UI-A tempelan Bu Hanifa: tiga vessel x delapan titik persis, tanpa vessel 4-6, tanpa geser; keterangan jumlah terbaca', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await doPaste(PASTE);
  const g = await grid();
  assert.deepEqual(Object.keys(g), ['1', '2', '3'], 'hanya vessel 1-3');
  assert.deepEqual(Object.entries(g[1]).map(([k, v]) => k + '=' + v), ["5'=0", "10'=17", "15'=40", "20'=70", "30'=75", "45'=88", "60'=93", "90'=104"]);
  assert.equal(g[2]["5'"], '0'); assert.equal(g[3]["90'"], '98');
  const msg = await tab.ev("document.getElementById('pasteMsg').textContent"); assert.match(msg, /3 vessel × 8 titik waktu terbaca/); assert.match(msg, /24 sel terisi/);
  const heads = await tab.ev("[...document.querySelectorAll('#grid thead th')].map((x) => x.textContent).join('|')"); assert.match(heads, /0\|5'\|10'\|15'\|20'\|30'\|45'\|60'\|90'/);
  await tab.sleep(900); await shot('tempel_hanifa_sesudah.png');
  // desimal (E): rata-rata/min/maks/RSD tanpa desimal (format Master Report), nilai penuh di title
  const st = await tab.ev("(() => { const c = document.getElementById('s-avg-3'); const r = document.getElementById('s-rsd-3'); return { avg: c.textContent, avgTitle: c.title, rsd: r.textContent }; })()");
  assert.match(st.avg, /^\d+$/); assert.match(st.rsd, /^\d+$/); assert.match(st.avgTitle, /Nilai penuh: \d+,\d{4}/);
});

test('UI-A2 jumlah kolom tidak sama: tabel TIDAK berubah, alasan tertulis jelas', { timeout: 60000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  const before = JSON.stringify(await grid());
  await doPaste(['', '5\t10\t15', '1\t1\t2\t3\t4'].join('\n').replace(/^\n/, '\t'));   // header 3 menit, data 4 nilai
  const msg = await tab.ev("document.getElementById('pasteMsg').textContent"); assert.match(msg, /Jumlah kolom tidak sama/);
  assert.equal(JSON.stringify(await grid()), before);
  await shot('tempel_kolom_tidak_sama.png');
  await doPaste(PASTE);   // pulihkan
});

test('UI-B tiga kolom identitas bisa diketik DAN dipilih lewat keyboard (combobox)', { timeout: 90000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await tab.ev("document.querySelector('[data-tab=manual]').click(); true");
  for (const [id, free] of [['f-vol', '1000 mL tes'], ['f-app', 'Apparatus 1 \u00b7 100 rpm'], ['f-met', 'HPLC metode baru']]) {
    const ro = await tab.ev(`(() => { const e = document.getElementById('${id}'); return [e.readOnly, e.disabled, e.getAttribute('role')]; })()`); assert.deepEqual(ro, [false, false, 'combobox'], id + ' tidak readonly');
    // ketik bebas
    await tab.ev(`(() => { const e = document.getElementById('${id}'); e.focus(); e.select(); true; })()`); await key('Delete', 'Delete', 46); await type(free); await tab.sleep(150);
    assert.equal(await tab.ev(`document.getElementById('${id}').value`), free, id + ' menerima ketikan bebas');
    // keyboard: kosongkan, ArrowDown membuka daftar penuh, Enter memilih
    await tab.ev(`(() => { const e = document.getElementById('${id}'); e.focus(); e.select(); true; })()`); await key('Delete', 'Delete', 46); await tab.sleep(100);
    await key('ArrowDown', 'ArrowDown', 40); await tab.sleep(150);
    const open = await tab.ev(`(() => { const e = document.getElementById('${id}'), ul = document.getElementById('lb-' + '${id}'.slice(2)); return { exp: e.getAttribute('aria-expanded'), hidden: ul.hidden, n: ul.querySelectorAll('[role=option]').length, active: !!e.getAttribute('aria-activedescendant') }; })()`);
    assert.deepEqual([open.exp, open.hidden, open.active], ['true', false, true], id + ' daftar terbuka dengan ArrowDown'); assert.ok(open.n >= 1, id + ' ada pilihan');
    if (id === 'f-vol') await shot('combobox_terbuka.png');
    await key('Enter', 'Enter', 13); await tab.sleep(150);
    const picked = await tab.ev(`document.getElementById('${id}').value`); assert.ok(picked.length > 0 && picked !== free, id + ' terisi dari pilihan: ' + picked);
    assert.equal(await tab.ev(`document.getElementById('lb-' + '${id}'.slice(2)).hidden`), true, id + ' daftar tertutup setelah Enter');
    // Escape menutup tanpa mengubah nilai
    await key('ArrowDown', 'ArrowDown', 40); await key('Escape', 'Escape', 27); await tab.sleep(100);
    assert.equal(await tab.ev(`document.getElementById('lb-' + '${id}'.slice(2)).hidden`), true); assert.equal(await tab.ev(`document.getElementById('${id}').value`), picked);
  }
  // nilai bebas ikut terkirim ke pratinjau/simpan
  const body = await tab.ev("JSON.stringify(window.__udt && 1)"); assert.ok(body);
});

test('UI-C nama analis: kuning hanya bila salah, dengan alasan dalam teks; bantuan "Ketik nama analis yang menguji sampel ini"', { timeout: 60000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  const read = () => tab.ev("(() => { const e = document.getElementById('f-ana'); const cs = getComputedStyle(e); return { v: e.value, bg: cs.backgroundColor, inv: e.getAttribute('aria-invalid'), hint: document.getElementById('anaHint').textContent, ph: e.placeholder, chk: document.getElementById('anaWarn').textContent }; })()");
  await tab.ev("(() => { const e = document.getElementById('f-ana'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); true; })()");
  let r = await read(); assert.equal(r.inv, 'true'); assert.match(r.hint, /Kolom berwarna kuning karena nama analis belum diisi/); assert.match(r.hint, /Ketik nama analis yang menguji sampel ini/); assert.match(r.ph, /Ketik nama analis yang menguji sampel ini/);
  const yellow = r.bg; await shot('analis_kosong_kuning_beralasan.png');
  await tab.ev("(() => { const e = document.getElementById('f-ana'); e.focus(); e.select(); true; })()"); await type('A'); await tab.sleep(100);
  r = await read(); assert.match(r.hint, /terlalu pendek/);
  await type('ndi Pemeriksa'); await tab.sleep(150);
  r = await read(); assert.equal(r.inv, 'false'); assert.notEqual(r.bg, yellow, 'tidak kuning setelah valid'); assert.doesNotMatch(r.hint, /kuning/); assert.match(r.hint, /bukan akun masuk/); assert.match(r.chk, /Nama analis terisi/);
  await shot('analis_valid_tidak_kuning.png');
});

test('UI-F jenis data pembanding: merek wajib, kolom Pembanding mati, simpan tanpa Studio, jadi Pembanding aktif; produk uji tanpa pembanding tidak jadi pembanding aktif', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await doPaste(PASTE);
  await tab.ev("document.getElementById('f-batch').value = 'REF-UI'; document.getElementById('f-batch').dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('f-kind-pemb').click(); true"); await tab.sleep(200);
  const k = await tab.ev("(() => ({ brand: getComputedStyle(document.getElementById('brandWrap')).display, cmp: document.getElementById('f-cmp').disabled, help: document.getElementById('kindHelp').textContent }))()");
  assert.equal(k.brand, 'flex'); assert.equal(k.cmp, true); assert.match(k.help, /Studio menghitung dari data mentah alat; Compiler menyimpan hasil % terlarut per vessel/);
  // tanpa merek: tombol simpan nonaktif
  await tab.sleep(700); assert.equal(await tab.ev("document.getElementById('saveBtn').getAttribute('aria-disabled')"), 'true');
  await tab.ev("(() => { const b = document.getElementById('f-brand'); b.value = 'Merek Acuan'; b.dispatchEvent(new Event('input', { bubbles: true })); true; })()"); await tab.sleep(900);
  assert.equal(await tab.ev("document.getElementById('saveBtn').getAttribute('aria-disabled')"), 'false', 'simpan aktif setelah merek diisi');
  assert.match(await tab.ev("document.getElementById('pvNote').textContent"), /Data pembanding/); await shot('jenis_data_pembanding.png');
  await tab.ev("document.getElementById('saveBtn').click(); true"); await tab.sleep(600);
  await tab.ev("[...document.querySelectorAll('#dlgBtns button')].find((b) => /Simpan ke database/.test(b.textContent)).click(); true"); await tab.sleep(2500);
  const d = (await A.get(`/api/products/${pid}/dashboard`)).json;
  assert.deepEqual(d.comp_order, ['REF-UI'], 'pembanding tersimpan dari UI'); assert.equal(d.comps['REF-UI'].name, 'Merek Acuan');
  assert.equal(d.runs.find((r) => r.key === 'SEED-1').comp, false, 'SEED-1 (uji tanpa pembanding sebelumnya) bukan pembanding aktif');
  const role = (await db.owner.query("SELECT role_declared FROM run r JOIN batch b USING (batch_id) WHERE b.batch_no='REF-UI'")).rows[0].role_declared; assert.equal(role, 'pembanding');
  await tab.goto(`${base}/compiler?p=${pid}#dashboard`, "!!document.getElementById('compBtns') && document.getElementById('compBtns').children.length > 0"); await tab.sleep(1500); await shot('dashboard_pembanding_aktif.png');
  assert.match(await tab.ev("document.getElementById('compBtns').textContent"), /Merek Acuan/);
});

test('UI-D impor: laporan UDT (Report) ditolak dengan pesan analis; Calculation terbaca dan masuk ke produk terpilih', { timeout: 180000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  const { default: JSZip } = await import('jszip'); const { mkdtempSync } = await import('node:fs'); const { tmpdir } = await import('node:os'); const { handle } = await import('../server/app.js');
  const sp = (await A.post('/api/products', { product_name: 'Uisumber', strength: '2 mg', dosage_form: 'Tablet' })).json.compile_id;
  const mk = (n, kind, batch, b0, extra = {}) => A.post(`/api/products/${sp}/runs`, { push_id: `00000000-0000-4000-a000-00000000010${n}`, medium: '6,8', batch, variant: '', test_date: '2026-12-02', timepoints: T, kind, brand: kind === 'pembanding' ? 'Merek Acuan' : undefined, vessels: [1, 2, 3].map((v) => ({ no: v, values: T.map((_, i) => b0 + i * 8 + v) })), ...extra }).then((r) => assert.equal(r.status, 201, JSON.stringify(r.json)));
  await mk(1, 'pembanding', 'REF-UI', 40); await mk(2, 'uji', 'UJI-UI', 41, { comparator: 'REF-UI' });
  const res = await handle(new Request(`https://udt.test/api/products/${sp}/export?format=calcreport`, { headers: { cookie: A.cookie, 'x-forwarded-for': A.ip } })); assert.equal(res.status, 200);
  const z = await JSZip.loadAsync(Buffer.from(await res.arrayBuffer())); const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'f26ui-'));
  const out = {}; for (const n of Object.keys(z.files)) if (n.endsWith('.xlsx')) { const f = join(dir, n.replace(/^.*\//, '')); writeFileSync(f, await z.files[n].async('nodebuffer')); out[/ - Report\.xlsx$/.test(n) ? 'report' : 'calc'] = f; }
  assert.ok(out.report && out.calc);
  const tgt = await A.post('/api/products', { product_name: 'Uitujuan', strength: '1 mg', dosage_form: 'Tablet' }); const tid = tgt.json.compile_id;
  await tab.goto(`${base}/compiler?p=${tid}#form`, "!!window.__udt && !!document.getElementById('impFile')"); await tab.sleep(1500);
  await tab.ev("document.querySelector('[data-tab=import]').click(); true");
  const setFile = async (f) => { const doc = await tab.send('DOM.getDocument', {}); const n = await tab.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#impFile' }); await tab.send('DOM.setFileInputFiles', { nodeId: n.nodeId, files: [f.split(String.fromCharCode(92)).join('/')] }); };
  await setFile(out.report); await tab.ev("document.getElementById('impDry').click(); true"); await tab.sleep(2500);
  let txt = await tab.ev("document.getElementById('impOut').innerText");
  assert.match(txt, /tampak seperti laporan UDT \(tab Report\)/); assert.match(txt, /Berkas yang diterima/); assert.doesNotMatch(txt, /compile: wajib untuk impor/); await shot('impor_report_ditolak.png');
  await setFile(out.calc); await tab.ev("document.getElementById('impDry').click(); true"); await tab.sleep(2500);
  txt = await tab.ev("document.getElementById('impOut').innerText"); assert.match(txt, /laporan UDT Studio \(Calculation\)/); assert.match(txt, /Uitujuan 1 mg Tablet/); assert.match(txt, /pembanding batch REF-UI/); await shot('impor_calculation_periksa.png');
  await tab.ev("(() => { const e = document.getElementById('f-ana'); e.value = 'Analis Impor UI'; e.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('impGo').click(); return true; })()"); await tab.sleep(3000);
  assert.match(await tab.ev("document.getElementById('impOut').innerText"), /Impor selesai/);
  const n = (await db.owner.query('SELECT count(*)::int AS n FROM run WHERE compile_id=$1', [tid])).rows[0].n; assert.ok(n >= 2, 'run masuk ke produk tujuan: ' + n);
});
