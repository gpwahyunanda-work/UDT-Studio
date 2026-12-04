// F28 (UI nyata lewat Chrome agen, CDP 9222): hover menit-kadar, tooltip (urutan, '-', balik di tepi), keyboard, sentuh, sorotan batch di semua kartu, warna (localStorage, kontras, reset), sumbu x mengikuti data, sumbu y 125% / naik otomatis.
// Bukti tangkapan layar ke evidence/f28/ bila UDT_F28_EVID diset. Bila Chrome agen tidak aktif, uji ini dilewati (dilaporkan, bukan gagal).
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
const EVID = process.env.UDT_F28_EVID || '';
let db, A, srv, base, tab, hi, lo;
const T = [5, 10, 15, 20, 30, 45, 60], T2 = [7, 20, 40, 60];
const vs = (times, f) => [1, 2, 3].map((v) => ({ no: v, values: times.map((t, i) => f(t, i) + v - 2) }));
const uid = (n) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
let n = 0;
const run = (id, o) => A.post(`/api/products/${id}/runs`, { push_id: uid(++n), medium: '1,2', variant: '', test_date: '2026-12-01', meta: { volume_text: '900 ml', apparatus_text: 'Apparatus 2 \u00b7 50 rpm', method: 'HPLC A' }, ...o });
before(async () => {
  if (!(await cdpUp())) return;
  db = await createTestDb('f28ui'); A = await loginAs('Admin F28 UI', 'admin', '10.28.5.1');
  for (const [name, hiVals] of [['Tinggi', true], ['Rendah', false]]) {
    const r = await A.post('/api/products', { product_name: name, strength: '150 mg', dosage_form: 'Kapsul' }); assert.equal(r.status, 201, JSON.stringify(r.json)); const id = r.json.compile_id;
    if (hiVals) hi = id; else lo = id;
    const k = hiVals ? 1.4 : 1;
    const specs = [
      { kind: 'pembanding', brand: 'Zeta', batch: 'REF-1', times: T, f: (t) => Math.min(100, 20 + t * 1.4) },
      { batch: 'B-C', times: T, f: (t) => Math.min(100 * k, 30 + t * 1.6 * k) },
      { batch: 'B-A', times: T, f: (t) => Math.min(100 * k, 25 + t * 1.5 * k) },
      { batch: 'B-B', times: T2, f: (t) => Math.min(100 * k, 35 + t * 1.2 * k) },
      ...[0, 1, 2].flatMap((m) => [{ medium: ['4,5', '6,8', 'Release'][m], kind: 'pembanding', brand: 'Zeta', batch: 'REF-1', times: T, f: (t) => Math.min(100, 15 + t * (1.2 + m / 5)) }, { medium: ['4,5', '6,8', 'Release'][m], batch: 'B-A', times: T, f: (t) => Math.min(100, 20 + t * (1 + m / 3)) }])
    ];
    for (const s of specs) { const { times, f, ...rest } = s; const o = await run(id, { medium: '1,2', ...rest, timepoints: times, vessels: vs(times, f) }); assert.equal(o.status, 201, JSON.stringify(o.json)); }
  }
  const port = 19090 + Math.floor(Math.random() * 9); base = `http://127.0.0.1:${port}`;
  const u = new URL(db.ownerUrl); const url = `${u.protocol}//udt_app:${APP_PW}@${u.host}/${db.name}`;
  srv = spawn(process.execPath, ['server/node-server.mjs', String(port)], { cwd: REPO, env: { ...process.env, DATABASE_URL: url, SESSION_SECRET: process.env.SESSION_SECRET, APP_ENV: 'dev' }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { await fetch(base + '/api/health'); break; } catch { await new Promise((x) => setTimeout(x, 150)); } }
  const lr = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ identity: A.email, password: 'kata-sandi-uji-tim' }) });
  const sid = /udt_session=([^;]+)/.exec(lr.headers.get('set-cookie'))[1];
  tab = await openTab(); await tab.send('Page.enable'); await tab.send('Network.enable');
  await tab.send('Network.setCookie', { name: 'udt_session', value: sid, url: base, httpOnly: true });
  await tab.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
});
after(async () => { try { if (tab) await tab.close(); } catch { /* */ } if (srv) srv.kill(); if (db) await db.drop(); });
const skipMsg = 'Chrome agen (CDP 9222) tidak aktif';
const open = async (id) => { await tab.goto(`${base}/compiler?p=${id}`, "document.querySelectorAll('#panels .plot[data-med]').length > 0 && !!window.UDTChart"); await tab.sleep(900); };
const shot = async (name) => { if (!EVID) return; mkdirSync(EVID, { recursive: true }); const s = await tab.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(EVID, name), Buffer.from(s.data, 'base64')); };
const key = (k, code, vk) => tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk }).then(() => tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }));
const KEYS = { right: ['ArrowRight', 'ArrowRight', 39], left: ['ArrowLeft', 'ArrowLeft', 37], esc: ['Escape', 'Escape', 27] };
const plotBox = (i = 0) => tab.ev(`(() => { const p = document.querySelectorAll('#panels .plot')[${i}]; p.scrollIntoView({ block: 'center' }); const r = p.querySelector('svg').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })()`);
const xOf = (R, minute, maxT) => R[0] + R[2] * (44 + minute / maxT * 340) / 400;   // ml = 44, pw = 340, viewBox 400
const hover = async (x, y) => { await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x - 30, y }); await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await tab.sleep(250); };
const tip = () => tab.ev("(() => { const t = document.querySelector('#panels .tt:not([hidden])'); return t ? { text: t.innerText.replace(/\\n+/g, ' | '), role: t.getAttribute('role'), flip: t.getAttribute('data-flip'), box: [t.getBoundingClientRect().left, t.getBoundingClientRect().right], plot: [t.parentNode.getBoundingClientRect().left, t.parentNode.getBoundingClientRect().right] } : null; })()");

test('A sumbu: x = gabungan menit data (proporsional), y = 125 bawaan; naik otomatis bila ada nilai >125 (garis 85% tetap); tetap 4 kartu', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await open(lo); await shot('sumbu_rendah_sebelum_hover.png');
  const a = await tab.ev("(() => { const p = document.querySelector('#panels .plot'); return { y: [...p.querySelectorAll('text.te')].map((x) => x.textContent), marks: [...p.querySelectorAll('svg > line[stroke=\"#8E9496\"]')].map((l) => Number(l.getAttribute('x1'))), cards: document.querySelectorAll('#panels > article').length, thr: !!p.querySelector('.thr-t') && p.querySelector('.thr-t').textContent }; })()");
  assert.deepEqual(a.y, ['0', '25', '50', '75', '100', '125']); assert.equal(a.cards, 4); assert.equal(a.thr, '85%');
  const mins = [0, 5, 7, 10, 15, 20, 30, 40, 45, 60];   // gabungan T dan T2 (+0)
  assert.equal(a.marks.length, mins.length, 'satu tanda per menit data, bukan 5 titik tetap');
  mins.forEach((m, i) => assert.ok(Math.abs(a.marks[i] - (44 + m / 60 * 340)) < 0.1, `menit ${m} di x=${a.marks[i]}`));
  await open(hi); await shot('sumbu_tinggi_otomatis.png');
  const b = await tab.ev("[...document.querySelector('#panels .plot').querySelectorAll('text.te')].map((x) => x.textContent)");
  assert.ok(Number(b.at(-1)) > 125 && Number(b.at(-1)) % 25 === 0, JSON.stringify(b)); assert.equal(b.at(-1), '150');
  const y85 = await tab.ev("(() => { const p = document.querySelector('#panels .plot svg'); const g = [...p.querySelectorAll('text.te')].map((x) => [Number(x.textContent), Number(x.getAttribute('y'))]); const thr = Number(p.querySelector('line.thr').getAttribute('y1')); return { g, thr }; })()");
  const [v0, y0] = y85.g[0], [v150, y150] = y85.g.at(-1); assert.ok(Math.abs(y85.thr - (y0 - 3.5 + (y150 - y0) * 85 / 150)) < 0.2, '85% tepat pada skala 0-150');
});

test('B hover: garis penuntun + tooltip "Menit N" memuat pembanding dulu lalu batch urut kode; kosong "-"; angka bulat seperti Report; balik di tepi kanan', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await open(lo); const R = await plotBox(0), y = R[1] + R[3] * 0.4;
  await hover(xOf(R, 7, 60), y);
  const k = await tip(); assert.ok(k, 'tooltip tampil'); assert.equal(k.role, 'tooltip');
  assert.match(k.text, /^Menit 7 \| Zeta \| - \| B-A \| - \| B-B \| \d+% \| B-C \| -$/, k.text);   // menit 7 hanya dimiliki B-B: yang lain kosong -> '-' (bukan 0)
  const guide = await tab.ev("(() => { const l = document.querySelector('#panels svg .hv line'); return l && Number(l.getAttribute('x1')); })()"); assert.ok(Math.abs(guide - (44 + 7 / 60 * 340)) < 0.1);
  assert.ok(await tab.ev("document.querySelectorAll('#panels svg .hv circle').length") >= 1, 'penanda titik pada garis yang punya nilai');
  await shot('hover_menit_7_kosong.png');
  await hover(xOf(R, 30, 60), y); const k2 = await tab.ev("document.querySelector('#panels .tt:not([hidden])').innerText"); assert.match(k2, /^Menit 30\n/); assert.match(k2, /Zeta\n\d+%\nB-A\n\d+%\nB-B\n-\nB-C\n\d+%$/, k2);   // menit 30: hanya B-B kosong
  assert.match(k2, /B-B\s*\n?-/);
  await hover(xOf(R, 60, 60) - 2, y); const e = await tip(); assert.equal(e.flip, '1', 'tepi kanan: tooltip membalik ke kiri'); assert.ok(e.box[0] >= e.plot[0] - 0.5 && e.box[1] <= e.plot[1] + 0.5, 'tidak keluar plot'); await shot('hover_tepi_kanan.png');
  await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 }); await tab.sleep(200); assert.equal(await tip(), null, 'kursor keluar: tooltip hilang');
});

test('C keyboard: plot dapat difokus; panah kiri/kanan pindah titik waktu; Esc menutup; pembaca layar (role tooltip, aria-describedby, live region)', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await open(lo);
  const a = await tab.ev("(() => { const p = document.querySelector('#panels .plot'); const d = document.getElementById(p.getAttribute('aria-describedby')); return { tab: p.tabIndex, role: p.getAttribute('role'), lbl: p.getAttribute('aria-label'), desc: d && d.getAttribute('role') }; })()");
  assert.equal(a.tab, 0); assert.equal(a.role, 'group'); assert.match(a.lbl, /Panah kiri dan kanan/); assert.equal(a.desc, 'tooltip');
  await tab.ev("document.querySelector('#panels .plot').scrollIntoView({block:'center'}); document.querySelector('#panels .plot').focus()");
  await key(...KEYS.right); let m1 = (await tip()).text.match(/^Menit (\d+)/)[1];
  await key(...KEYS.right); let m2 = (await tip()).text.match(/^Menit (\d+)/)[1]; assert.ok(Number(m2) > Number(m1), `${m1} -> ${m2}`);
  await key(...KEYS.left); assert.equal((await tip()).text.match(/^Menit (\d+)/)[1], m1);
  const live = await tab.ev("document.querySelector('#panels .plot .sr').textContent"); assert.match(live, /^Menit \d+: Zeta .+; B-A .+; B-B .+; B-C /);
  for (let i = 0; i < 20; i++) await key(...KEYS.right); assert.equal((await tip()).text.match(/^Menit (\d+)/)[1], '60', 'berhenti di menit terakhir');
  for (let i = 0; i < 20; i++) await key(...KEYS.left); assert.equal((await tip()).text.match(/^Menit (\d+)/)[1], '0');
  await shot('keyboard_fokus.png');
  await key(...KEYS.esc); assert.equal(await tip(), null, 'Esc menutup tooltip');
});

test('D sentuh: ketuk titik pada plot menampilkan tooltip; ketuk di luar menutupnya', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await open(lo);
  await tab.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 }); await tab.sleep(300);
  const R = await plotBox(0), x = xOf(R, 20, 60), y = R[1] + R[3] * 0.4;
  try {
    await tab.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await tab.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await tab.sleep(300);
    const k = await tip(); assert.ok(k && /^Menit 20 /.test(k.text), JSON.stringify(k));
    await tab.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 5, y: 5 }] }); await tab.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await tab.sleep(300);
    assert.equal(await tip(), null);
  } finally { await tab.send('Emulation.setTouchEmulationEnabled', { enabled: false }); }
});

test('E sorotan: klik chip atau garis menyorot satu batch di SEMUA kartu (lain 0,2; sorotan lebih tebal; pembanding tetap terbaca); klik lagi/Esc mengembalikan', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await open(lo);
  const st = () => tab.ev("(() => { const o = {}; document.querySelectorAll('#panels polyline[data-k]').forEach((l) => { const c = l.closest('article').getAttribute('data-med'); (o[c] ||= {})[l.getAttribute('data-k')] = [l.style.opacity, l.style.strokeWidth]; }); return { o, pressed: [...document.querySelectorAll('[data-hlk][aria-pressed=true]')].length }; })()");
  const base0 = await st(); Object.values(base0.o).forEach((c) => Object.values(c).forEach((v) => assert.deepEqual(v, ['', ''], 'tanpa sorotan: gaya bawaan'))); assert.equal(base0.pressed, 0);
  await tab.ev("document.querySelector('#panels .chip[data-hlk=\"B-A\"]').click()"); await tab.sleep(150);
  const s1 = await st(); assert.ok(Object.keys(s1.o).length >= 3, 'beberapa kartu bergaris');
  for (const [med, c] of Object.entries(s1.o)) { assert.equal(c['B-A'][0], '1', med); assert.equal(c['B-A'][1], '3.6', med); for (const [k, v] of Object.entries(c)) { if (k === 'B-A') continue; assert.equal(v[0], k === 'REF-1' ? '0.55' : '0.2', `${med} ${k}`); } }
  assert.ok(s1.pressed >= 2, 'chip dan legenda B-A aria-pressed'); await shot('sorot_B-A.png');
  await tab.ev("document.querySelector('#panels .chip[data-hlk=\"B-A\"]').click()"); await tab.sleep(100); Object.values((await st()).o).forEach((c) => Object.values(c).forEach((v) => assert.deepEqual(v, ['', ''])));
  await tab.ev("document.querySelector('#panels polyline[data-hk=\"B-C\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))"); await tab.sleep(100);
  assert.equal((await st()).o['1,2']['B-C'][0], '1'); assert.equal((await st()).o['1,2']['B-A'][0], '0.2', 'klik garis menyorot');
  await tab.ev("document.querySelector('.lgb[data-hlk=\"B-A\"]').click()"); await tab.sleep(100); assert.equal((await st()).o['1,2']['B-A'][0], '1', 'klik legenda memindahkan sorotan');
  await key(...KEYS.esc); await tab.sleep(100); Object.values((await st()).o).forEach((c) => Object.values(c).forEach((v) => assert.deepEqual(v, ['', ''], 'Esc mengembalikan')));
  // chip tetap Enter/Spasi dapat dioperasikan keyboard
  await tab.ev("document.querySelector('#panels .chip[data-hlk=\"B-B\"]').focus()"); await key('Enter', 'Enter', 13); await tab.sleep(100); assert.equal((await st()).o['1,2']['B-B'][0], '1');
  await key(...KEYS.esc);
});

test('F warna: pemilih + palet; tersimpan di localStorage per produk+batch, bertahan setelah muat ulang; legenda/chip/garis ikut; kontras >= 3:1; kembalikan standar', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await open(lo); await tab.ev("localStorage.clear()"); await open(lo);
  const col = () => tab.ev("(() => ({ line: document.querySelector('#panels polyline[data-k=\"B-A\"]').getAttribute('stroke'), chip: document.querySelector('#panels .chip[data-hlk=\"B-A\"] path').getAttribute('fill'), lg: document.querySelector('.lgb[data-hlk=\"B-A\"] path').getAttribute('fill'), ls: Object.keys(localStorage).filter((k) => k.startsWith('udt_f28_color:')) }))()");
  const c0 = await col(); assert.deepEqual(c0.ls, []);
  await tab.ev("document.getElementById('colorBtn').click()"); await tab.sleep(300); await shot('dialog_warna.png');
  assert.ok(await tab.ev("!!document.querySelector('[role=dialog] input[type=color][data-cpick=\"B-A\"]') && document.querySelectorAll('[role=dialog] [data-ck=\"B-A\"][data-cs]').length === 8"), 'pemilih bebas + 8 warna palet');
  await tab.ev("document.querySelector('[data-ck=\"B-A\"][data-cs=\"#A8467F\"]').click()"); await tab.sleep(200);
  const c1 = await col(); assert.equal(c1.line, '#A8467F'); assert.equal(c1.chip, '#A8467F'); assert.equal(c1.lg, '#A8467F'); assert.deepEqual(c1.ls, [`udt_f28_color:${lo}:B-A`]);
  // warna bebas berkontras rendah (kuning) digelapkan otomatis >= 3:1 dan diberi tahu
  await tab.ev("(() => { const i = document.querySelector('input[data-cpick=\"B-A\"]'); i.value = '#ffff00'; i.dispatchEvent(new Event('change', { bubbles: true })); })()"); await tab.sleep(200);
  const c2 = await col(); assert.notEqual(c2.line.toUpperCase(), '#FFFF00'); const ratio = await tab.ev(`UDTChart.contrast(${JSON.stringify(c2.line)}, '#FFFFFF')`); assert.ok(ratio >= 3, c2.line + ' ' + ratio);
  assert.match(await tab.ev("document.getElementById('clrMsg').textContent"), /digelapkan menjadi #[0-9A-F]{6} agar kontras/);
  await tab.ev("document.querySelector('[data-ck=\"B-A\"][data-cs=\"#A8467F\"]').click()"); await tab.sleep(150);
  await tab.ev("document.querySelector('#dlgBtns button').click()"); await tab.sleep(150);
  await open(lo); assert.equal((await col()).line, '#A8467F', 'bertahan setelah muat ulang'); await shot('warna_tersimpan.png');
  await open(hi); const other = await tab.ev("document.querySelector('#panels polyline[data-k=\"B-A\"]').getAttribute('stroke')"); assert.notEqual(other, '#A8467F', 'warna per produk: produk lain tidak terpengaruh');
  await open(lo); await tab.ev("document.getElementById('colorBtn').click()"); await tab.sleep(250); await tab.ev("document.getElementById('clrReset').click()"); await tab.sleep(200);
  const c3 = await col(); assert.equal(c3.line, c0.line); assert.deepEqual(c3.ls, []); assert.match(await tab.ev("document.getElementById('clrMsg').textContent"), /Warna standar dikembalikan/);
  await key(...KEYS.esc); await tab.sleep(150);
});

test('G tata letak tidak rusak: tepat 4 kartu 2x2; jumlah chip per kartu = jumlah batch terpilih yang berdata; tooltip tidak menambah elemen yang keluar kartu', { timeout: 120000 }, async (t) => {
  if (!tab) return t.skip(skipMsg);
  await open(lo);
  const o = await tab.ev("(() => { const a = [...document.querySelectorAll('#panels > article')]; const R = (e) => e.getBoundingClientRect(); return { n: a.length, grid: a.map((x) => [Math.round(R(x).left), Math.round(R(x).top)]), chips: a.map((x) => x.querySelectorAll('.chip').length), sel: document.querySelectorAll('#matrix input[data-key]:checked').length, noPlot: a.map((x) => x.querySelectorAll('.plot').length) }; })()");
  assert.equal(o.n, 4); assert.equal(new Set(o.grid.map((g) => g[0])).size, 2, '2 kolom'); assert.equal(new Set(o.grid.map((g) => g[1])).size, 2, '2 baris');
  assert.equal(o.chips[0], o.sel); assert.ok(o.sel >= 3);
  const R = await plotBox(0); await hover(xOf(R, 15, 60), R[1] + R[3] * 0.4);
  const out = await tab.ev("(() => { const a = document.querySelector('#panels > article'); const ar = a.getBoundingClientRect(); return [...a.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < ar.left - 1 || r.right > ar.right + 1 || r.bottom > ar.bottom + 1); }).length; })()");
  assert.equal(out, 0, 'tidak ada elemen keluar kartu saat tooltip tampil');
});
