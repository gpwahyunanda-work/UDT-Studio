/* UDT Compiler: UI dari HTML tim (Mockup_Langkah6_Compile_UDT_Vastrol_v3.html), tampilan/kelas/teks dipertahankan.
   Beda dari mockup: data berasal dari API (bukan var D tertanam); TIDAK ada rumus f2/statistik di sini (server yang menghitung:
   f2_sheet aturan tim dan f2_langkah4 modul asli); tombol dan isian tersambung ke server (docs/KONTRAK_API_COMPILER.md). Teks dari server dirender lewat esc(). */
(function () {
'use strict';
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
// F14: penanda grafik STABIL per batch. Indeks = urutan masuk (tertua = 0; data baru tidak menggeser yang lama): warna = indeks mod 8, bentuk = (indeks + indeks div 8) mod 4 -> 32 kombinasi unik. Tidak bergantung urutan klik/centang.
var SLOT = ['#0064A2', '#B85C00', '#2E7D32', '#8E24AA', '#C62828', '#00838F', '#6E7387', '#9A7B00'];
var FIRST3 = ['1,2', '4,5', '6,8'];
var IC = {
  sim: '<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  rap: '<svg width="13" height="13" viewBox="0 0 16 16" role="img" aria-label="Sangat cepat (f2 hanya informasi)"><path d="M3 4l4.2 4L3 12M8.5 4l4.2 4-4.2 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  not: '<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  inv: '<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 8h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
};
var KT = { sim: 'Similar', rap: 'Similar (sangat cepat, f2 hanya informasi)', not: 'Not Similar' };
var WARN = '<svg width="15" height="15" viewBox="0 0 16 16" role="img" aria-label="Ada peringatan"><path d="M8 1.8L15 14H1z" fill="#FFF7C2" stroke="#5C4A00" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.2v3.6" stroke="#5C4A00" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.9" r=".9" fill="#5C4A00"/></svg>';
var okIcon = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style="flex:none;margin-top:2px"><circle cx="8" cy="8" r="7" fill="#E6F0F6"/><path d="M4.5 8.4l2.4 2.4 4.6-4.8" fill="none" stroke="#004B7A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var warnIcon = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style="flex:none;margin-top:2px"><path d="M8 1.8L15 14H1z" fill="#FFF7C2" stroke="#5C4A00" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.2v3.6" stroke="#5C4A00" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.9" r=".9" fill="#5C4A00"/></svg>';
var infoIcon = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style="flex:none;margin-top:2px"><circle cx="8" cy="8" r="7" fill="#EFEFEF"/><path d="M8 7.2v4" stroke="#353744" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="4.9" r=".95" fill="#353744"/></svg>';
var TONE = { warn: 'background:var(--pharos-yellow-tint);color:var(--pharos-warn-ink)', bad: 'background:var(--pharos-red-tint);color:var(--pharos-red)', info: 'background:var(--pharos-gray);color:var(--pharos-slate)' };
var INP_ON = 'width:100%;height:36px;padding:0 8px;border:1px solid var(--pharos-control);border-radius:var(--pharos-radius);background:var(--pharos-white);font-size:13px;text-align:right;font-variant-numeric:tabular-nums;color:var(--pharos-ink)';
var INP_OFF = 'width:100%;height:36px;padding:0 8px;border:1px solid var(--pharos-line);border-radius:var(--pharos-radius);background:var(--pharos-gray-soft);font-size:13px;text-align:right';
var INP_ZERO = INP_ON + ';background:var(--pharos-gray-soft);color:var(--pharos-muted)';
var TD_STAT = 'padding:6px 8px;text-align:right;font-variant-numeric:tabular-nums;font-size:13px;';
var TH_COL = 'padding:6px 3px;font-weight:600;font-size:12px;color:var(--pharos-slate);text-align:center';

function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function fdate(s) { var p = s.split('-'); return Number(p[2]) + ' ' + MON[parseInt(p[1], 10) - 1] + ' ' + p[0]; }
function fmtR(x) {   // F26 (E): Average/Min/Max/%RSD = format sel Master_Report.xlsx ("0": tanpa desimal, bulat setengah-menjauhi-nol seperti Excel); hitungan tetap angka penuh
  if (!(typeof x === 'number' && isFinite(x))) return '\u2013'; var r = Math.round(Math.abs(x) + 1e-9) * (x < 0 ? -1 : 1); return String(r === 0 ? 0 : r);
}
function fmt(x, d) { return (typeof x === 'number' && isFinite(x)) ? x.toFixed(d == null ? 1 : d).replace('.', ',') : '–'; }
// F12: nama analis/pemeriksa DIKETIK pengguna; diingat per sesi peramban (sessionStorage), tetap bisa diubah. Dikirim pada tiap simpan/impor/ubah/hapus/pulihkan (server menolak kosong: 400).
var ANA_KEY = 'udt_analyst', WRITE_ANA = /^\/api\/(products|products\/\d+\/(runs|delete|restore)|compiles\/\d+\/aliases|runs\/\d+|runs\/\d+\/(delete|restore)|imports\/xlsx|ingest\/commit)(\?.*)?$/;
function anaStored() { try { return sessionStorage.getItem(ANA_KEY) || ''; } catch (e) { return ''; } }
function anaStore(v) { try { sessionStorage.setItem(ANA_KEY, String(v == null ? '' : v)); } catch (e) { /* tanpa penyimpanan sesi */ } }
function anaValid(v) { v = String(v == null ? '' : v).trim().replace(/ {2,}/g, ' '); var n = Array.from(v).length; return n >= 2 && n <= 80 && !/[\u0000-\u001f\u007f-\u009f]/.test(v) ? v : ''; }
function api(method, path, body, raw) {
  var h = {}, b;
  if (method !== 'GET' && WRITE_ANA.test(path) && anaValid(anaStored())) { if (raw) raw.headers['x-analyst-name'] = encodeURIComponent(anaValid(anaStored())); else if (body) body.analyst_name = anaValid(anaStored()); }
  if (raw) { h = raw.headers; b = raw.body; } else if (body) { h['content-type'] = 'application/json'; b = JSON.stringify(body); }
  return fetch(path, { method: method, credentials: 'same-origin', headers: h, body: b }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401) { showLogin(); } if (r.status === 403 && j.must_change_password) { location.assign('/ganti-sandi'); } return { status: r.status, j: j }; });
  });
}
function uuid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  var h = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
}

var ME = null, PRODUCTS = [], PID = null, D = null, INFO = null;
var st = { comp: null, sel: [], q: '', inc: 'valid', from: '', to: '', fresh: null, msg: '', med4: null, idx: {} };
function rankIdx() { var rows = D ? D.runs.filter(function (r) { return !r.comp; }) : [], o = {}; rows.forEach(function (r, i) { o[r.key] = rows.length - 1 - i; }); st.idx = o; return o; }
function userColor(k) { try { var v = UDTChart.fixColor(localStorage.getItem(UDTChart.colorKey(PID, k)) || ''); return v ? v.hex : ''; } catch (e) { return ''; } }   // F28: warna pilihan pengguna (localStorage per produk + batch), kontras >= 3:1
function setUserColor(k, hex) { try { if (hex) localStorage.setItem(UDTChart.colorKey(PID, k), hex); else localStorage.removeItem(UDTChart.colorKey(PID, k)); } catch (e) { /* tanpa penyimpanan */ } }
function sty(key) { var n = st.idx[key] || 0; return { color: userColor(key) || SLOT[n % 8], shape: (n + Math.floor(n / 8)) % 4 }; }
function selOrdered() { var ord = D ? D.runs.map(function (r) { return r.key; }) : []; return st.sel.filter(function (k) { return ord.indexOf(k) >= 0; }).sort(function (a, b) { return ord.indexOf(a) - ord.indexOf(b); }); }

// ---------- dialog ----------
function dialog(title, bodyHtml, buttons, read) {
  return new Promise(function (resolve) {
    var root = $('dlgRoot'), back = document.createElement('div');
    back.style.cssText = 'position:fixed;inset:0;background:rgba(20,24,31,.5);z-index:100;display:flex;align-items:center;justify-content:center;padding:12px;font-family:var(--pharos-font)';
    var box = document.createElement('div'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    box.style.cssText = 'background:var(--pharos-white);border-radius:var(--pharos-radius);max-width:560px;width:100%;max-height:90vh;overflow:auto;padding:18px 20px;color:var(--pharos-ink);font-size:14px;line-height:1.45;box-shadow:0 0 0 1px var(--pharos-control)';
    box.innerHTML = '<h2 style="margin:0 0 10px;font-family:var(--pharos-font);font-size:18px;font-weight:600">' + esc(title) + '</h2><div id="dlgBody">' + bodyHtml + '</div><div id="dlgBtns" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px;justify-content:flex-end"></div>';
    back.appendChild(box); root.appendChild(back);
    var opener = document.activeElement;   // F11 K-5: fokus kembali ke pemicu saat dialog ditutup
    function done(v) { document.removeEventListener('keydown', onKey); if (read) dialog.last = read(box); back.remove(); if (opener && opener.isConnected && opener.focus) opener.focus(); resolve(v); }
    function onKey(e) {
      if (!box.isConnected) return;
      if (e.key === 'Escape') { done(null); return; }
      if (e.key !== 'Tab') return;   // F11 K-5: focus trap; Tab dan Shift+Tab berputar di dalam dialog
      var f = Array.prototype.filter.call(box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'), function (x) { return x.offsetParent !== null || x === document.activeElement; });
      if (!f.length) { e.preventDefault(); return; }
      var i = f.indexOf(document.activeElement);
      if (!box.contains(document.activeElement)) { e.preventDefault(); f[0].focus(); }
      else if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
    document.addEventListener('keydown', onKey);
    var first = null;
    buttons.forEach(function (b) {
      var el = document.createElement('button'); el.type = 'button'; el.textContent = b.text;
      el.style.cssText = 'min-height:44px;padding:0 18px;border-radius:var(--pharos-radius);font-weight:600;font-size:14px;cursor:pointer;' + (b.primary ? 'border:0;background:var(--pharos-blue);color:var(--pharos-white)' : 'border:1px solid var(--pharos-blue);background:var(--pharos-white);color:var(--pharos-blue)');
      el.addEventListener('click', function () { done(b.value); });
      $('dlgBtns').appendChild(el); if (!first || b.primary) first = el;
    });
    if (first) first.focus();
  });
}

// ---------- sesi (F10: masuk lewat halaman masuk server; di sini hanya membaca akun) ----------
function showView(name) {
  ['form', 'dashboard', 'users'].forEach(function (v) { $(v).style.display = v === name ? 'block' : 'none'; });
  $('topnav').style.display = 'block';
}
function showLogin() { ME = null; location.reload(); }   // sesi habis/dicabut: muat ulang = halaman masuk dari server
function okAna() {   // nama analis wajib diketik (2 sampai 80 karakter); disimpan di sesi peramban lalu dikirim api()
  var el = $('mg-ana') || $('f-ana'), v = anaValid(el ? el.value : anaStored());
  if (!v) return Promise.resolve({ status: 400, j: { error: 'Isi nama analis (2 sampai 80 karakter) dulu.' } });
  anaStore(v); return Promise.resolve({ status: 200, j: {} });
}

function isWriter() { return ME && (ME.role === 'formdev' || ME.role === 'andev' || ME.role === 'penulis' || ME.role === 'admin'); }   // F27: formdev, andev, admin (penulis = peran lama)
function isAdmin() { return ME && ME.role === 'admin'; }
function boot() {
  api('GET', '/api/me').then(function (r) {
    if (r.status !== 200) { showLogin(); return; }
    ME = r.j;
    document.body.setAttribute('data-role', ME.role);
    $('navF').style.display = isWriter() ? '' : 'none';
    $('addRunLink').style.display = isWriter() ? 'inline-flex' : 'none';   // F15: '' menghapus inline-flex (teks naik ke atas tombol)
    $('rmBtn').style.display = isWriter() ? '' : 'none';
    $('prodMenuWrap').style.display = isWriter() ? '' : 'none';   // F29: menu produk (hapus lunak / Produk terhapus) untuk formdev, andev, admin
    return api('GET', '/api/products').then(function (p) {
      PRODUCTS = p.j.products || [];
      var q = new URLSearchParams(location.search).get('p'), saved = null;
      try { saved = sessionStorage.getItem('udt_prod'); } catch (x) { saved = null; }
      var pick = PRODUCTS.filter(function (x) { return String(x.id) === (q || saved); })[0] || PRODUCTS.filter(function (x) { return x.run_count > 0; })[0] || PRODUCTS[0];
      fillPicker(pick ? pick.id : null);
      if (pick) return selectProduct(pick.id); D = null; route();
    });
  }).catch(function (err) { try { console.error('boot', err); } catch (x) { /* abaikan */ } toast('Server tidak terjangkau.'); });
}
function fillPicker(id) {
  $('prodPick').innerHTML = PRODUCTS.map(function (p) { return '<option value="' + p.id + '"' + (p.id === id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('');
}
$('prodPick').addEventListener('change', function () { selectProduct(Number($('prodPick').value)); });

function selectProduct(id) {
  PID = id; try { sessionStorage.setItem('udt_prod', String(id)); } catch (x) { /* abaikan */ }
  loadAppr().then(function () { if (D) render(); });
  st.sel = []; st.q = ''; st.month = ''; st.fresh = null; $('q').value = '';
  return Promise.all([api('GET', '/api/products/' + id + '/dashboard'), isWriter() ? api('GET', '/api/products/' + id) : Promise.resolve({ status: 200, j: null })]).then(function (rs) {
    if (rs[0].status !== 200) { D = null; $('dashTitle').textContent = 'Compile profil disolusi'; $('dashApi').textContent = rs[0].j.error || 'Data tidak dapat dimuat.'; route(); return; }
    D = rs[0].j; INFO = rs[1].j;
    st.comp = D.comp_order[0] || null;
    rankIdx(); var rows = visibleRows(true); st.sel = rows.filter(function (r) { return anyValid(r); }).slice(0, 3).map(function (r) { return r.key; }); st.msg = ''; st.med4 = null;
    $('prodPick').value = String(id);
    fillMonths(); fillForm();
    route();
  });
}
function reloadDash() { return Promise.all([api('GET', '/api/products/' + PID + '/dashboard'), loadAppr()]).then(function (rs) { var r = rs[0]; if (r.status === 200) { D = r.j; rankIdx(); if (!D.comps[st.comp]) st.comp = D.comp_order[0] || null; fillMonths(); } }); }

// ---------- dashboard ----------
function runBy(k) { for (var i = 0; i < D.runs.length; i++) { if (D.runs[i].key === k) return D.runs[i]; } return null; }
function anyValid(r) { return Object.keys(r.prof).some(function (m) { return r.prof[m].valid; }); }
function visibleRows(skipQ) {
  return D.runs.filter(function (r) { return !r.comp; }).filter(function (r) {
    if (st.inc === 'valid' && !anyValid(r)) return false;
    if ((st.from || st.to) && !(r.dates || [r.date]).some(function (d) { return d && (!st.from || d >= st.from) && (!st.to || d <= st.to); })) return false;
    if (!skipQ && st.q && r.key.toLowerCase().indexOf(st.q.toLowerCase()) < 0) return false;
    return true;
  });
}
function fillMonths() {   // F23: batas rentang = tanggal uji terawal dan terbaru di SELURUH data (semua medium); bawaan kosong = mencakup semua
  var p = D.product, f = $('dt-from'), t = $('dt-to');
  [f, t].forEach(function (x) { x.min = p.date_min || ''; x.max = p.date_max || ''; });
  f.value = st.from; t.value = st.to;
  f.title = t.title = p.date_min ? 'Data uji: ' + fdate(p.date_min) + ' – ' + fdate(p.date_max) : 'Belum ada tanggal uji';
}
function shapePath(sh, x, y, r) {
  var f = function (n) { return n.toFixed(1); };
  if (sh === 0) return 'M' + f(x - r) + ' ' + f(y) + 'a' + r + ' ' + r + ' 0 1 0 ' + f(2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0 ' + f(-2 * r) + ' 0z';
  if (sh === 1) return 'M' + f(x - r) + ' ' + f(y - r) + 'h' + f(2 * r) + 'v' + f(2 * r) + 'h' + f(-2 * r) + 'z';
  if (sh === 2) return 'M' + f(x) + ' ' + f(y - r * 1.2) + 'L' + f(x + r * 1.1) + ' ' + f(y + r * 0.9) + 'L' + f(x - r * 1.1) + ' ' + f(y + r * 0.9) + 'z';
  return 'M' + f(x) + ' ' + f(y - r * 1.25) + 'L' + f(x + r * 1.25) + ' ' + f(y) + 'L' + f(x) + ' ' + f(y + r * 1.25) + 'L' + f(x - r * 1.25) + ' ' + f(y) + 'z';
}
var HOLD = '<svg width="14" height="14" viewBox="0 0 16 16" role="img" aria-label="Ditahan saat impor"><path d="M5 3v10M11 3v10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
function cellHtml(c) { return '<div role="cell"><div class="cell ' + c.cls + '" title="' + esc(c.tip) + '">' + (c.kind === 'hold' ? HOLD : (c.kind ? IC[c.kind] : '')) + '<span>' + c.txt + '</span></div></div>'; }
function noticeHtml() {
  if (!st.fresh) return '';
  var f = st.fresh;
  return '<div role="status" style="border-radius:var(--pharos-radius);padding:12px 16px;font-size:13.5px;background:var(--pharos-blue-tint);border:1px solid var(--pharos-blue-line);color:var(--pharos-blue-dark)"><b>Run ' + esc(f.batch) + ' ' + esc(f.medName) + ' masuk database</b> dan sekarang tampil di dashboard' + (f.f2 !== null ? ' (f2 ' + fmt(f.f2) + ' · ' + esc(KT[f.kind] || '') + ')' : '') + '. Disimpan oleh ' + esc(f.ana) + '.</div>';
}
function render() {
  if (!D) { return; }
  rankIdx(); st.sel = selOrdered();
  var p = D.product;
  $('dashTitle').textContent = 'Compile profil disolusi — ' + p.name;
  $('dashApi').textContent = p.api ? (p.api_uncertain ? 'API belum pasti (sheet menulis ' + p.api + ')' : 'API ' + p.api) : '';
  var MED = D.media.filter(function (m) { return m.visible !== false; });   // F29: Air/Release/medium lain hanya tampil bila produk punya data di medium itu (muncul otomatis saat ada data)
  var comp = D.comps[st.comp], other = null;
  D.comp_order.forEach(function (k) { if (!other && k !== st.comp) other = D.comps[k]; });
  var cRun = comp ? runBy(comp.key) : null, oRun = other ? runBy(other.key) : null, nNot = 0;
  var TM = D.times, maxT = TM[TM.length - 1] || 60;
  function detail(c) {   // F17: rincian sel = angka RESMI Langkah 4 (f2, status, n, Total); sheet lama dan hitung ulang tim hanya catatan pembanding
    var d = function (x) { return x == null ? '\u2013' : fmt(x); };
    var t = 'f2 ' + fmt(c.f2) + ' \u2014 ' + KT[c.k] + '\nLangkah 4 (resmi): n = ' + (c.n == null ? '\u2013' : c.n) + ', Total = ' + d(c.total);
    if (c.sheet) t += '\nCatatan: sheet lama mencetak f2 ' + fmt(c.sheet.f2) + ' (' + (KT[c.sheet.k] || '\u2013') + ', n = ' + (c.sheet.n == null ? '\u2013' : c.sheet.n) + ', Total = ' + d(c.sheet.total) + ')';
    t += '\nCatatan: hitung ulang tim (n = 3) f2 ' + fmt(c.f2s) + ' (' + (KT[c.ks] || '\u2013') + ')';
    if (c.cause) t += '\nPenyebab selisih: ' + c.cause;
    return t;
  }
  function cellOf(run, mid) { var m = (D.cells[st.comp] || {})[run.key]; return m ? m[mid] : null; }
  function cellsFor(run, count) {
    var out = [];
    MED.forEach(function (m) {
      var pf = run.prof[m.id], cp = cRun && cRun.prof[m.id], c = (comp && cp && pf) ? cellOf(run, m.id) : null;
      if (pf && (pf.held || (cp && cp.held)) && run.key !== (comp && comp.key)) { out.push({ kind: 'hold', cls: 'k-pend', txt: '', tip: 'Ditahan saat impor: ' + (pf.held || cp.held) }); return; }
      if (!m.has || !pf || !cp || !c || run.key === (comp && comp.key)) { out.push({ kind: '', cls: 'k-none', txt: '\u2014', tip: m.has ? (comp ? 'Tidak ada data' : 'Belum ada pembanding: f2 belum dihitung') : 'Belum ada data ' + m.name }); return; }
      if (!pf.valid) {
        if (st.inc === 'valid') { out.push({ kind: '', cls: 'k-none', txt: '\u2014', tip: 'Run tidak valid (disembunyikan)' }); return; }
        out.push({ kind: 'inv', cls: 'k-inv', txt: fmt(c.f2), tip: 'Run tidak valid: ' + (run.invalid[m.id] || '') }); return;
      }
      if (count && c.k === 'not') nNot++;
      var fresh = st.fresh && st.fresh.key === run.key && st.fresh.mid === m.id;
      out.push({ kind: c.k, cls: 'k-' + c.k + (fresh ? ' newc' : ''), txt: fmt(c.f2), tip: detail(c) });
    });
    return out;
  }
  var all = visibleRows(true), rows = visibleRows(false), cellsByKey = {};
  all.forEach(function (r) { cellsByKey[r.key] = cellsFor(r, true); });
  $('compBtns').innerHTML = D.comp_order.map(function (id) { var c = D.comps[id], on = st.comp === id; return '<button type="button" class="seg' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-comp="' + esc(id) + '"><b>' + esc(c.name) + '</b><span>' + esc(c.lot) + '</span></button>'; }).join('');
  var big = "font-family:var(--pharos-font);font-weight:700;font-size:30px;line-height:1.1";
  var withData = MED.filter(function (m) { return m.has; }).length, empty = MED.filter(function (m) { return !m.has; }).map(function (m) { return m.name; });
  var fl = D.findings.filter(function (f) { return !f.comp || f.comp === st.comp; });
  $('stats').innerHTML = '<div><div style="' + big + '">' + all.length + '</div><div style="color:var(--pharos-muted);font-size:13px">batch ' + esc(p.name) + ' terkompilasi</div></div>' +
    '<div><div style="' + big + '">' + withData + ' <span style="font-size:18px;color:var(--pharos-muted)">dari ' + MED.length + '</span></div><div style="color:var(--pharos-muted);font-size:13px">medium berisi data' + (empty.length ? ' (' + esc(empty.join(', ')) + ' kosong)' : '') + '</div></div>' +
    '<div><div style="' + big + ';color:var(--pharos-red)">' + nNot + '</div><div style="color:var(--pharos-muted);font-size:13px">' + (comp ? 'hasil Not Similar terhadap ' + esc(comp.name) : 'hasil Not Similar (belum ada pembanding)') + '</div></div>' +
    '<div><div style="' + big + ';color:var(--pharos-warn-ink)">' + fl.length + '</div><div style="color:var(--pharos-muted);font-size:13px">temuan perlu dicek (di bawah)</div></div>';
  $('notice').innerHTML = noticeHtml();
  $('mxTitle').textContent = comp ? 'Matriks f2 terhadap ' + comp.name : 'Matriks f2 (belum ada produk pembanding)';
  var heads = MED.map(function (m, j) { var n = 0; all.forEach(function (r) { if (cellsByKey[r.key][j].kind === 'not') n++; }); return '<div role="columnheader"><div>' + esc(m.name) + '</div><div class="' + (n > 0 ? 'sum-not' : 'sum-ok') + '" style="font-weight:400;font-size:12px">' + (m.has ? (comp ? n + ' Not Similar' : 'Tanpa pembanding') : 'Tanpa data') + '</div></div>'; }).join('');
  var h = '<div role="row" class="rw hd"><div role="columnheader"><span style="position:absolute;left:-9999px">Tampilkan di grafik</span></div><div role="columnheader">Batch</div>' + heads + '<div role="columnheader"><span class="sr">Peringatan</span></div><div role="columnheader" class="c-act">Aksi</div><div role="columnheader">Status Approval</div></div>';
  if (comp) h += '<div role="row" class="rw pin"><div></div><div role="cell" style="padding:6px 8px 6px 21px"><div style="font-weight:600">' + esc(comp.name) + ' <span style="font-size:12px;background:var(--pharos-ink);color:var(--pharos-white);border-radius:var(--pharos-radius);padding:1px 6px;margin-left:4px">Aktif</span></div><div style="font-size:12px;color:var(--pharos-muted)">' + esc(comp.lot) + (comp.maker ? ' \u00b7 ' + esc(comp.maker) : '') + '</div></div>' + cellsFor(cRun, false).map(cellHtml).join('') + '<div></div><div class="actc"></div><div></div></div>';
  if (other) h += '<div role="row" class="rw pin"><div></div><div role="cell" style="padding:6px 8px 6px 21px"><div style="font-weight:600">' + esc(other.name) + '</div><div style="font-size:12px;color:var(--pharos-muted)">Pembanding lain \u00b7 ' + esc(other.lot) + ' \u00b7 f2 terhadap yang aktif</div></div>' + cellsFor(oRun, false).map(cellHtml).join('') + '<div></div><div class="actc"></div><div></div></div>';
  rows.forEach(function (r) {
    var on = st.sel.indexOf(r.key) >= 0, sy = sty(r.key), w = D.warn[r.key];
    h += '<div role="row" class="rw"><div role="cell"><label style="display:flex;align-items:center;justify-content:center;width:44px;height:48px;cursor:pointer"><input type="checkbox" data-key="' + esc(r.key) + '"' + (on ? ' checked' : '') + ' aria-label="Tampilkan ' + esc(r.key) + ' pada grafik" style="width:18px;height:18px;margin:0;cursor:pointer"></label></div>' +
      '<div role="cell" class="bcell"><div class="bname"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="' + (on ? shapePath(sy.shape, 7, 7, 4.2) : '') + '" fill="' + (on ? sy.color : 'transparent') + '"/></svg><span class="bcode">' + esc(r.code) + '</span></div>' + (r.variant ? '<div class="bvar"><span class="vchip">' + esc(r.variant) + '</span></div>' : '') + '<div class="bdate">' + (r.date ? fdate(r.date) : 'tanggal kosong') + '</div></div>' + cellsByKey[r.key].map(cellHtml).join('') +
      '<div role="cell" class="flagc">' + (w ? '<span title="' + esc(w) + '" style="display:inline-flex">' + WARN + '</span>' : '') + '</div>' +
      '<div role="cell" class="actc">' + (isWriter() ? '<button type="button" class="btn-s mg-btn" data-manage="' + esc(r.key) + '" aria-label="Kelola data uji ' + esc(r.key) + ' (ubah, hapus, jejak)">Kelola</button>' : '') + '</div>' + apCell(r) + '</div>';
  });
  if (!rows.length) h += '<div style="padding:18px 16px;color:var(--pharos-muted)">' + (D.runs.length ? 'Tidak ada batch yang cocok dengan pencarian.' : 'Belum ada data. Tambahkan run lewat Tambah data run.') + '</div>';
  $('matrix').innerHTML = h; $('matrix').style.setProperty('--mc', String(MED.length)); $('matrix').style.setProperty('--axw', isWriter() ? '72px' : '0px');
  var spl = document.querySelector('.split'); if (spl) spl.classList.add('wide');   // F29: SATU tata letak untuk semua produk (matriks lebar penuh di atas, grafik 2x2 di bawahnya); dulu bergantung jumlah medium (>4) sehingga Vastrol, Rosu-Eze, Avram tampil lain
  $('mxNote').textContent = st.msg || ''; $('mxNote').setAttribute('data-warn', st.msg ? '1' : '0');
  var lg = '<span style="font-weight:600;font-family:var(--pharos-font);font-size:16px;margin-right:4px">Profil rerata, ' + withData + ' medium</span>' + (empty.length ? '<span style="color:var(--pharos-muted);font-size:13px">' + esc(empty.join(', ')) + ': belum ada data</span>' : '');
  if (comp) lg += '<span style="display:inline-flex;align-items:center;gap:6px"><svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke="#202729" stroke-width="3" stroke-linecap="round"/></svg>' + esc(comp.name) + ' (aktif)</span>';
  if (other) lg += '<span style="display:inline-flex;align-items:center;gap:6px"><svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke="#666666" stroke-width="2" stroke-dasharray="6 4" stroke-linecap="round"/></svg>' + esc(other.name) + '</span>';
  st.sel.forEach(function (k) { var r = runBy(k); if (!r) return; var sy = sty(k); lg += '<button type="button" class="lgb" data-hlk="' + esc(k) + '" aria-pressed="false" title="Klik untuk menyorot batch ini; klik lagi atau tekan Esc untuk mengembalikan"><svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true"><line x1="1" y1="7" x2="25" y2="7" stroke="' + sy.color + '" stroke-width="2" stroke-linecap="round"/><path d="' + shapePath(sy.shape, 7, 7, 4.2) + '" transform="translate(6 0)" fill="' + sy.color + '" stroke="#FFFFFF" stroke-width="1"/></svg>' + esc(r.code) + (r.variant ? ' ' + esc(r.variant) : '') + '</button>'; });
  lg += '<span style="display:inline-flex;align-items:center;gap:6px;color:var(--pharos-muted)"><svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke="#8E9496" stroke-width="1" stroke-dasharray="2 3"/></svg>85%</span>';
  if (st.sel.length) lg += '<button type="button" class="btn-s" id="colorBtn" aria-haspopup="dialog">Warna batch</button>';   // F28
  $('legend').innerHTML = lg;
  var W = 400, H = 250, ml = 44, mr = 16, mt = 12, mb = 46, pw = W - ml - mr, ph = H - mt - mb;
  var CH = UDTChart; st.cd = {};   // F28: py/px/ticks dihitung per medium di panelHtml (sumbu x mengikuti titik waktu data; sumbu y 125% atau naik otomatis)
  function seriesFor(m) {
    var oP = other && oRun && oRun.prof[m.id], cP = comp && cRun && cRun.prof[m.id], ser = [];
    if (oP) ser.push({ kind: 'other', key: other.key, label: other.name, color: '#666666', dash: true, avg: oP.avg, w: 2 });
    if (cP) ser.push({ kind: 'comp', key: comp.key, label: comp.name, color: '#202729', avg: cP.avg, w: 3 });
    st.sel.forEach(function (k) {
      var r = runBy(k), pf = r && r.prof[m.id], sy = sty(k); if (!pf || (!pf.valid && st.inc === 'valid')) return;   // F29: profil batch tetap digambar walau belum ada pembanding (f2 saja yang kosong)
      ser.push({ kind: 'batch', key: k, code: r.code, variant: r.variant || '', label: r.code + (r.variant ? ' ' + r.variant : ''), color: sy.color, shape: sy.shape, avg: pf.avg, w: 2 });
    });
    return ser;
  }
  var allV = []; MED.forEach(function (m) { if (m.has) seriesFor(m).forEach(function (s) { s.avg.forEach(function (v) { allV.push(v); }); }); });
  var YMAX = CH.niceYMax(allV);
  function py(v) { return mt + (1 - Math.max(0, Math.min(v, YMAX)) / YMAX) * ph; }
  // F14: tepat 4 kartu 2x2. Tiga pertama = pH 1,2 / 4,5 / 6,8. Kartu keempat: Air bila ada data Air, selain itu Release bila ada data; bila keduanya ada = tab (bukan kartu kelima); bila tidak ada = kartu kosong berukuran sama.
  var firstThree = FIRST3.map(function (id) { return MED.filter(function (m) { return m.id === id; })[0]; }).filter(Boolean);
  var rest = MED.filter(function (m) { return FIRST3.indexOf(m.id) < 0; }), cand = rest.filter(function (m) { return m.has; });
  var m4 = cand.length ? (cand.filter(function (m) { return m.id === st.med4; })[0] || cand[0]) : (rest[0] || { id: '_lain', name: 'Medium lain', desc: 'Release, Air, atau medium lain', has: false, other: true });   // F29: kartu keempat kosong tetap ada (2x2), tanpa menyebut Air
  st.panelFn = panelHtml;
  function panelHtml(m, tabs) {
    var head = '<div class="ph"><div style="min-width:0"><h3>' + esc(m.name) + '</h3><div class="d">' + esc(m.desc) + '</div></div>' + (tabs || '') + '</div>';
    var art = '<article data-med="' + esc(m.id) + '">' + head;
    if (!m.has) return art + '<div class="plot empty"><div class="t">' + (m.other ? 'Belum ada data medium lain (Release, Air) untuk ' : 'Belum ada data ' + esc(m.name) + ' untuk ') + esc(p.name) + '</div><div class="s">' + (m.other ? 'Kartu ini terisi otomatis bila produk punya data Release, Air, atau medium lain.' : 'Kuadran ini terisi setelah satu run medium ' + esc(m.name) + ' ditambahkan.') + '</div>' + (isWriter() && !m.other ? '<a href="#form" data-addmed="' + esc(m.id) + '" style="display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid var(--pharos-blue);border-radius:var(--pharos-radius);font-weight:600;font-size:13px;text-decoration:none">Tambah data ' + esc(m.name) + '</a>' : '') + '</div><div class="chips"></div></article>';
    var ser = seriesFor(m), idxs = CH.unionIdx(ser.map(function (x) { return x.avg; }), TM), mins = idxs.map(function (i) { return TM[i]; }), maxT = mins[mins.length - 1] || 60;
    function px(t) { return ml + CH.xFrac(t, maxT) * pw; }
    function pts(a) { var o = []; idxs.forEach(function (i) { if (a[i] !== null && a[i] !== undefined) o.push(px(TM[i]).toFixed(1) + ',' + py(a[i]).toFixed(1)); }); return o.join(' '); }
    st.cd[m.id] = { ser: ser, idxs: idxs, mins: mins, maxT: maxT, ml: ml, pw: pw, W: W, mt: mt, ph: ph, ymax: YMAX };
    var s = '<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Profil disolusi rerata pada ' + esc(m.name) + '">';
    CH.yTicks(YMAX).forEach(function (v) { s += '<line class="gl" x1="' + ml + '" y1="' + py(v).toFixed(1) + '" x2="' + (W - mr) + '" y2="' + py(v).toFixed(1) + '"/><text class="tk te" x="' + (ml - 6) + '" y="' + (py(v) + 3.5).toFixed(1) + '">' + v + '</text>'; });
    mins.forEach(function (t) { s += '<line x1="' + px(t).toFixed(1) + '" y1="' + (mt + ph) + '" x2="' + px(t).toFixed(1) + '" y2="' + (mt + ph + 4) + '" stroke="#8E9496" stroke-width="1"/>'; });
    CH.thinTicks(mins, maxT, pw).forEach(function (t) { s += '<text class="tk tm" x="' + px(t).toFixed(1) + '" y="' + (mt + ph + 18) + '">' + t + '</text>'; });
    s += '<line class="thr" x1="' + ml + '" y1="' + py(85).toFixed(1) + '" x2="' + (W - mr) + '" y2="' + py(85).toFixed(1) + '"/>';
    s += '<text class="tk thr-t" x="' + (ml + 4) + '" y="' + (py(85) - 5).toFixed(1) + '" style="text-anchor:start">85%</text>';   // F15: label garis 85% (>= 12 px)
    var dots = '', hits = '', chips = '';
    ser.forEach(function (x) {
      s += '<polyline class="ln w' + x.w + (x.dash ? ' d1' : '') + '" data-k="' + esc(x.key) + '" data-kind="' + x.kind + '" data-w="' + x.w + '" points="' + pts(x.avg) + '" stroke="' + x.color + '"/>';
      if (x.kind !== 'batch') return;
      var k = x.key, r = runBy(k);
      TM.forEach(function (t, q) { if (q > 0 && x.avg[q] !== null && x.avg[q] !== undefined) dots += '<path class="dot" data-k="' + esc(k) + '" data-kind="batch" d="' + shapePath(x.shape, px(t), py(x.avg[q]), 3.6) + '" fill="' + x.color + '"/>'; });
      hits += '<polyline data-hk="' + esc(k) + '" points="' + pts(x.avg) + '" fill="none" stroke="transparent" stroke-width="12" stroke-linejoin="round" pointer-events="stroke" style="cursor:pointer"/>';   // F28: area klik garis (sorotan)
      var c = cellOf(r, m.id);
      var mk = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="' + shapePath(x.shape, 7, 7, 4.2) + '" fill="' + x.color + '" stroke="#FFFFFF" stroke-width="1"/></svg>';
      var cap = esc(r.code) + (r.variant ? ' ' + esc(r.variant) : '');
      if (!c) { chips += '<span class="chip k-none" role="button" tabindex="0" aria-pressed="false" data-hlk="' + esc(k) + '" data-chip="' + esc(k) + '|' + esc(m.id) + '" title="' + (comp ? 'Tidak ada f2 untuk batch ini pada medium ini' : 'Belum ada pembanding: f2 belum dihitung') + '">' + mk + cap + '</span>'; return; }
      if (c.held) { chips += '<span class="chip k-pend" role="button" tabindex="0" aria-pressed="false" data-hlk="' + esc(k) + '" data-chip="' + esc(k) + '|' + esc(m.id) + '" title="Ditahan saat impor: ' + esc(c.held) + '">' + mk + cap + ' · ditahan</span>'; return; }   // F17 (F16-02): blok ditahan tanpa angka
      // F14: chip = nilai RESMI yang sama dengan matriks, ekspor, dan cetak (c.f2 = Langkah 4, F17).
      chips += '<span class="chip k-' + c.k + '" role="button" tabindex="0" aria-pressed="false" data-hlk="' + esc(k) + '" data-chip="' + esc(k) + '|' + esc(m.id) + '" title="Klik untuk menyorot batch ini">' + mk + cap + ' \u00b7 ' + fmt(c.f2) + '</span>';
    });
    s += dots + hits + '<text class="tk tm" x="' + (ml + pw / 2) + '" y="' + (H - 6) + '">Waktu (menit)</text></svg>';
    return art + '<div class="plot" tabindex="0" role="group" data-med="' + esc(m.id) + '" aria-label="Grafik ' + esc(m.name) + '. Panah kiri dan kanan memilih menit, Esc menutup." aria-describedby="tt-' + esc(m.id) + '">' + s + '<div class="tt" id="tt-' + esc(m.id) + '" role="tooltip" hidden></div><span class="sr" aria-live="polite"></span></div><div class="chips">' + chips + '</div></article>';
  }
  var tabs4 = cand.length > 1 ? '<div class="tabs" role="tablist" aria-label="Medium kuadran keempat">' + cand.map(function (m) { return '<button type="button" role="tab" data-med4="' + esc(m.id) + '" aria-selected="' + (m.id === m4.id) + '">' + esc(m.name) + '</button>'; }).join('') + '</div>' : '';
  $('panels').innerHTML = firstThree.map(function (m) { return panelHtml(m, ''); }).join('') + (m4 ? panelHtml(m4, tabs4) : '');
  st.tipPlot = null; applyHl();   // F28
  $('chartNote').textContent = 'Angka pada label batch adalah f2 terhadap ' + (comp ? comp.name : '–') + '. Sumbu y: % terlarut rerata; sumbu x: menit. Sumbu x mengikuti titik waktu data; sumbu y 0-125% (naik otomatis bila ada nilai lebih tinggi). Arahkan kursor atau tekan panah kiri/kanan pada grafik untuk melihat nilai tiap menit; klik nama batch atau garisnya untuk menyorot.';
  $('flagBody').innerHTML = fl.length ? fl.map(function (f) {
    return '<tr class="flagrow"><td style="padding-left:16px;font-weight:600">' + esc(f.batch) + '</td><td>' + esc(f.medium) + '</td><td><span class="chip" style="' + (TONE[f.tone] || TONE.info) + '">' + esc(f.type) + '</span></td><td style="padding-right:16px">' + esc(f.text) + '</td></tr>';
  }).join('') : '<tr class="flagrow"><td colspan="4" style="padding-left:16px;color:var(--pharos-muted)">Tidak ada temuan.</td></tr>';
  printParts(fl, rows, comp);
  // F24: tiga unduhan berlabel bahasa analis (menggantikan 'Ekspor ke sheet'). Calculation & Report dan Summary = Master Template resmi.
  var ex = ''; var lk = 'display:block;padding:8px 12px;border-radius:var(--pharos-radius);color:var(--pharos-ink);text-decoration:none;font-size:13.5px;line-height:1.35';
  var ds = 'display:block;font-size:12px;color:var(--pharos-muted);font-weight:400';
  var base = '/api/products/' + PID + '/export?format=';
  // F31 (F30-01): Report/Summary resmi memuat paling banyak 7 titik waktu; beri tahu SEBELUM mengunduh
  var scopeRows = st.expScope === 'all' ? D.runs : D.runs.filter(function (r) { return st.sel.indexOf(r.key) >= 0; });
  if (cRun && scopeRows.indexOf(cRun) < 0) scopeRows = scopeRows.concat([cRun]);
  var over = MED.map(function (m) { var mx = 0; scopeRows.forEach(function (r) { var pf = r.prof[m.id]; if (pf && pf.points > mx) mx = pf.points; }); return { name: m.name, n: mx }; }).filter(function (x) { return x.n > 7; });
  if (over.length) ex += '<div class="exwarn" role="note"><b>Report resmi hanya memuat 7 titik waktu.</b> ' + over.map(function (x) { return esc(x.name) + ' punya ' + x.n + ' titik'; }).join('; ') + ', jadi untuk ' + 'medium itu' + ' hanya Calculation yang dibuat. Report dan Summary-nya dilewati dan dicatat di CATATAN.txt dalam berkas zip. Data tetap utuh di Compiler dan tetap ada di Calculation.</div>';
  var selTxt = st.sel.length ? st.sel.map(function (k) { return esc(k); }).join(', ') : 'belum ada yang dicentang';
  ex += '<div role="group" aria-label="Batch yang masuk ke Calculation &amp; Report dan Summary" class="exscope"><div class="exscope-h">Batch yang diunduh (Calculation &amp; Report, Summary)</div>' +
    '<label><input type="radio" name="exscope" value="sel"' + (st.expScope === 'all' ? '' : ' checked') + '> <span><b>Batch terpilih (standar)</b><span style="' + ds + '">' + st.sel.length + ' batch: ' + selTxt + '</span></span></label>' +
    '<label><input type="radio" name="exscope" value="all"' + (st.expScope === 'all' ? ' checked' : '') + '> <span><b>Semua batch</b><span style="' + ds + '">' + all.length + ' batch pada produk ini</span></span></label></div>';
  ex += '<a role="menuitem" href="' + base + 'calcreport" data-dl="calcreport" style="' + lk + '"><strong>Calculation &amp; Report (Excel)</strong><span style="' + ds + '">Lembar perhitungan dan laporan siap cetak, satu berkas per medium berdata, format Master Template resmi. Diunduh sebagai .zip.</span></a>';
  ex += '<a role="menuitem" href="' + base + 'summary" data-dl="summary" style="' + lk + '"><strong>Summary (Excel)</strong><span style="' + ds + '">Ringkasan batch dan tanggal uji (sesuai pilihan di atas), satu tab per medium berdata, format Master Summary.</span></a>';
  ex += '<div role="group" aria-label="Data mentah" style="' + lk + '"><strong>Data mentah</strong><span style="' + ds + '">Satu baris per vessel dan titik waktu, untuk diolah sendiri.</span><span style="display:flex;gap:14px;margin-top:4px"><a role="menuitem" href="' + base + 'csv" style="color:var(--pharos-blue);font-weight:600">.csv</a><a role="menuitem" href="' + base + 'tsv" style="color:var(--pharos-blue);font-weight:600">.tsv</a></span></div>';
  $('expMenu').innerHTML = ex;
}
// ---------- F28: hover menit-kadar, sorotan batch, warna batch (logika murni di /compiler/chart.js) ----------
function plotOf(el) { return el && el.closest ? el.closest('#panels .plot[data-med]') : null; }
function hideTip() {
  st.tipPlot = null; st.tipIdx = null;
  [].forEach.call(document.querySelectorAll('#panels .tt'), function (t) { t.hidden = true; });
  [].forEach.call(document.querySelectorAll('#panels svg .hv'), function (n) { n.remove(); });
}
function idxAt(plot, clientX) {
  var cd = st.cd && st.cd[plot.getAttribute('data-med')], r = plot.querySelector('svg').getBoundingClientRect(); if (!cd || !r.width) return 0;
  var x = (clientX - r.left) / r.width * cd.W; return UDTChart.nearestIdx(cd.mins, cd.maxT, Math.max(0, Math.min(1, (x - cd.ml) / cd.pw)));
}
function tipRowHtml(r) {
  var sw = r.kind === 'batch' ? '<svg width="24" height="12" viewBox="0 0 24 12" aria-hidden="true"><line x1="1" y1="6" x2="23" y2="6" stroke="' + r.color + '" stroke-width="2"/><path d="' + shapePath(r.shape, 12, 6, 3.6) + '" fill="' + r.color + '" stroke="#FFFFFF"/></svg>'
    : '<svg width="24" height="12" viewBox="0 0 24 12" aria-hidden="true"><line x1="1" y1="6" x2="23" y2="6" stroke="' + r.color + '" stroke-width="' + (r.kind === 'comp' ? 3 : 2) + '"' + (r.dash ? ' stroke-dasharray="6 4"' : '') + '/></svg>';
  return '<div class="tt-r' + (r.has ? '' : ' no') + '">' + sw + '<span class="tt-n">' + esc(r.label) + '</span><b class="tt-v">' + esc(r.text) + '</b></div>';
}
function showTip(plot, i, announce) {
  var cd = st.cd && st.cd[plot.getAttribute('data-med')]; if (!cd || !cd.mins.length) return;
  i = Math.max(0, Math.min(cd.mins.length - 1, i));
  if (st.tipPlot === plot && st.tipIdx === i && !announce) return;
  hideTip(); st.tipPlot = plot; st.tipIdx = i;
  var ti = cd.idxs[i], t = cd.mins[i], tt = UDTChart.tooltipRows(cd.ser, ti, t, fmtR), svg = plot.querySelector('svg'), tip = plot.querySelector('.tt');
  var x = cd.ml + UDTChart.xFrac(t, cd.maxT) * cd.pw, yy = function (v) { return cd.mt + (1 - Math.max(0, Math.min(v, cd.ymax)) / cd.ymax) * cd.ph; };
  var g = '<g class="hv" pointer-events="none"><line x1="' + x.toFixed(1) + '" y1="' + cd.mt + '" x2="' + x.toFixed(1) + '" y2="' + (cd.mt + cd.ph) + '" stroke="#202729" stroke-width="1" stroke-dasharray="3 2"/>';
  cd.ser.forEach(function (s) { var v = s.avg[ti]; if (v !== null && v !== undefined) g += '<circle cx="' + x.toFixed(1) + '" cy="' + yy(v).toFixed(1) + '" r="5.5" fill="none" stroke="' + s.color + '" stroke-width="2"/>'; });
  svg.insertAdjacentHTML('beforeend', g + '</g>');
  tip.innerHTML = '<div class="tt-h">' + esc(tt.title) + '</div>' + tt.rows.map(tipRowHtml).join('');
  tip.style.left = '0px'; tip.style.top = '0px'; tip.hidden = false;   // ukur dari pojok kiri agar lebar tidak terpotong sebelum diposisikan
  var pr = plot.getBoundingClientRect(), sr = svg.getBoundingClientRect(), pos = UDTChart.placeTip((sr.left - pr.left) + x * sr.width / cd.W, pr.width, pr.height, tip.offsetWidth, tip.offsetHeight, 12);
  tip.style.left = pos.left + 'px'; tip.style.top = pos.top + 'px'; tip.setAttribute('data-flip', pos.flipped ? '1' : '0');
  if (announce) plot.querySelector('.sr').textContent = UDTChart.ariaText(tt);
}
function startIdx(plot) { var cd = st.cd && st.cd[plot.getAttribute('data-med')]; return cd && cd.mins.length > 1 ? 1 : 0; }
function applyHl() {   // sorotan satu batch: garis lain opacity 0,2 dan garis sorotan lebih tebal; pembanding tetap terbaca (0,55); berlaku di semua kartu
  if (st.hl && st.sel.indexOf(st.hl) < 0) st.hl = null;
  [].forEach.call(document.querySelectorAll('#panels [data-k]'), function (n) {
    var s = UDTChart.lineStyle(n.getAttribute('data-kind'), n.getAttribute('data-k'), st.hl);
    n.style.opacity = st.hl ? String(s.opacity) : '';
    if (n.tagName.toLowerCase() === 'polyline') n.style.strokeWidth = st.hl ? String(Number(n.getAttribute('data-w')) * s.w) : '';
  });
  [].forEach.call(document.querySelectorAll('[data-hlk]'), function (n) { var on = !!st.hl && st.hl === n.getAttribute('data-hlk'); n.setAttribute('aria-pressed', on ? 'true' : 'false'); n.classList.toggle('hl', on); });
}
function toggleHl(k) { st.hl = st.hl === k ? null : k; applyHl(); }
(function initChartUi() {
  var pn = $('panels');
  pn.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; var p = plotOf(e.target); if (!p) { hideTip(); return; } showTip(p, idxAt(p, e.clientX)); });
  pn.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') hideTip(); });
  pn.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch') return; var p = plotOf(e.target); if (p) showTip(p, idxAt(p, e.clientX)); });
  document.addEventListener('pointerdown', function (e) { if (!e.target.closest || !e.target.closest('#panels .plot')) hideTip(); });
  pn.addEventListener('focusin', function (e) { var p = e.target.classList && e.target.classList.contains('plot') ? e.target : null; if (p && p.matches(':focus-visible') && st.tipPlot !== p) showTip(p, startIdx(p), true); });
  pn.addEventListener('focusout', function (e) { if (e.target.classList && e.target.classList.contains('plot')) hideTip(); });
  pn.addEventListener('keydown', function (e) {
    var p = e.target.classList && e.target.classList.contains('plot') ? e.target : null; if (!p) return;
    var cd = st.cd && st.cd[p.getAttribute('data-med')]; if (!cd || !cd.mins.length) return;
    var cur = st.tipPlot === p ? st.tipIdx : startIdx(p), to = null;
    if (e.key === 'ArrowRight') to = cur + 1; else if (e.key === 'ArrowLeft') to = cur - 1; else if (e.key === 'Home') to = 0; else if (e.key === 'End') to = cd.mins.length - 1;
    if (to === null) return; e.preventDefault(); showTip(p, to, true);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || $('dlgRoot').firstChild) return;
    hideTip(); if (st.hl) { st.hl = null; applyHl(); }
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#colorBtn')) { colorDialog(); return; }
    var h = e.target.closest && e.target.closest('[data-hk],[data-hlk]'); if (h) toggleHl(h.getAttribute('data-hk') || h.getAttribute('data-hlk'));
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.chip[data-hlk]')) { e.preventDefault(); toggleHl(e.target.getAttribute('data-hlk')); }
  });
})();
function colorDialog() {
  var keys = st.sel.slice(), CH = UDTChart;
  var rows = keys.map(function (k) {
    var r = runBy(k); if (!r) return ''; var sy = sty(k), lab = esc(r.code) + (r.variant ? ' ' + esc(r.variant) : '');
    return '<div class="clr-row" data-crow="' + esc(k) + '"><div class="clr-n"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="' + shapePath(sy.shape, 7, 7, 4.2) + '" fill="' + sy.color + '" data-cmark="1"/></svg><b>' + lab + '</b></div>' +
      '<label class="clr-p">Warna bebas <input type="color" data-cpick="' + esc(k) + '" value="' + sy.color.toLowerCase() + '" aria-label="Warna bebas untuk ' + lab + '"></label>' +
      '<div class="clr-sw" role="group" aria-label="Palet aman buta warna untuk ' + lab + '">' + CH.PALETTE.map(function (c) { return '<button type="button" class="swatch" data-cs="' + c.hex + '" data-ck="' + esc(k) + '" style="background:' + c.hex + '" aria-label="' + c.name + ' ' + c.hex + '" title="' + c.name + ' ' + c.hex + '"></button>'; }).join('') + '</div></div>';
  }).join('');
  dialog('Warna batch pada grafik', '<p style="margin:0 0 10px;font-size:13.5px">Warna garis, legenda, dan chip mengikuti pilihan Anda. Pilihan disimpan di peramban ini (per produk dan batch). Warna yang kontrasnya di bawah 3:1 terhadap latar grafik disesuaikan otomatis.</p>' + rows +
    '<div id="clrMsg" role="status" aria-live="polite" style="min-height:20px;font-size:13px;margin:8px 0"></div><button type="button" class="btn-s" id="clrReset" style="min-height:44px;padding:0 14px">Kembalikan warna standar</button>', [{ text: 'Selesai', value: 1, primary: true }]);
  var body = $('dlgBody'), msg = function (t) { $('clrMsg').textContent = t; };
  function sync() { [].forEach.call(body.querySelectorAll('[data-cpick]'), function (i) { var k = i.getAttribute('data-cpick'); i.value = sty(k).color.toLowerCase(); var mk = i.closest('.clr-row').querySelector('[data-cmark]'); if (mk) mk.setAttribute('fill', sty(k).color); }); }
  function pick(k, hex) {
    var f = CH.fixColor(hex); if (!f) return; setUserColor(k, f.hex); render(); sync();
    msg(f.adjusted ? 'Warna digelapkan menjadi ' + f.hex + ' agar kontras garis minimal 3:1 terhadap latar.' : 'Warna ' + f.hex + ' dipakai.');
  }
  body.addEventListener('change', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-cpick'); if (k) pick(k, e.target.value); });
  body.addEventListener('click', function (e) {
    var s = e.target.closest('[data-cs]'); if (s) { pick(s.getAttribute('data-ck'), s.getAttribute('data-cs')); return; }
    if (e.target.closest('#clrReset')) { keys.forEach(function (k) { setUserColor(k, ''); }); render(); sync(); msg('Warna standar dikembalikan.'); }
  });
}

document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-comp]'); if (b) { st.comp = b.getAttribute('data-comp'); st.fresh = null; render(); return; }
  var dl = e.target.closest('[data-dl]');
  if (dl) { e.preventDefault(); var href = dl.getAttribute('href'), kind = dl.getAttribute('data-dl');
    if (st.expScope !== 'all' && (kind === 'calcreport' || kind === 'summary')) {   // F29: batch terpilih (standar) = yang dicentang di matriks; server memvalidasi daftar putih
      if (!st.sel.length) { $('expMenu').style.display = 'none'; $('expBtn').setAttribute('aria-expanded', 'false'); toast('Belum ada batch yang dicentang di matriks. Centang batch yang ingin diunduh, atau pilih "Semua batch" di menu Unduh hasil.'); return; }
      href += st.sel.map(function (k) { return '&batches=' + encodeURIComponent(k); }).join('');
    }
    $('expMenu').style.display = 'none'; $('expBtn').setAttribute('aria-expanded', 'false'); downloadTemplate(href); return; }
  var sc = e.target.closest('input[name="exscope"]'); if (sc) { st.expScope = sc.value; return; }
  var pmb = e.target.closest('#prodMenuBtn');
  if (pmb) { var pm = $('prodMenu'), po = pm.style.display !== 'flex'; pm.style.display = po ? 'flex' : 'none'; pmb.setAttribute('aria-expanded', po ? 'true' : 'false'); return; }
  var pa = e.target.closest('[data-prodact]');
  if (pa) { $('prodMenu').style.display = 'none'; $('prodMenuBtn').setAttribute('aria-expanded', 'false'); if (pa.getAttribute('data-prodact') === 'del') openDeleteProduct(); else openDeletedProducts(); return; }
  if (!e.target.closest('#prodMenu')) $('prodMenu').style.display = 'none';
  var t = e.target.closest('#expBtn');
  if (t) { var mn = $('expMenu'), open = mn.style.display !== 'flex'; mn.style.display = open ? 'flex' : 'none'; t.setAttribute('aria-expanded', open ? 'true' : 'false'); return; }
  if (!e.target.closest('#expMenu')) $('expMenu').style.display = 'none';
  var tb = e.target.closest('[data-med4]'); if (tb) { var id4 = tb.getAttribute('data-med4'); st.med4 = id4; render(); var nb = [].slice.call(document.querySelectorAll('[data-med4]')).filter(function (x) { return x.getAttribute('data-med4') === id4; })[0]; if (nb) nb.focus(); return; }
  var am = e.target.closest('[data-addmed]'); if (am) { st.wantMed = am.getAttribute('data-addmed'); }
});
document.addEventListener('change', function (e) {
  var k = e.target.getAttribute && e.target.getAttribute('data-key'); if (!k) return;
  var s = st.sel.slice(), i = s.indexOf(k), msg = '';
  if (i >= 0) s.splice(i, 1);
  else {
    if (s.length >= 4) {   // F14: batas 4; yang digeser = yang TERTUA menurut waktu masuk (bukan urutan klik)
      var ord = D.runs.map(function (r) { return r.key; }), old = s.slice().sort(function (a, b) { return ord.indexOf(b) - ord.indexOf(a); })[0];
      s.splice(s.indexOf(old), 1); msg = 'Grafik memuat paling banyak 4 batch. ' + old + ' (paling lama masuk) dilepas agar ' + k + ' tampil.';
    }
    s.push(k);
  }
  st.sel = s; st.msg = msg; st.fresh = null; render();
  var again = [].slice.call(document.querySelectorAll('input[data-key]')).filter(function (x) { return x.getAttribute('data-key') === k; })[0]; if (again) again.focus();
});
$('st').addEventListener('change', function (e) { st.inc = e.target.value; st.fresh = null; render(); });
$('q').addEventListener('input', function (e) { st.q = e.target.value; render(); });
['dt-from', 'dt-to'].forEach(function (id) { $(id).addEventListener('change', function (e) { st[id === 'dt-from' ? 'from' : 'to'] = e.target.value; st.fresh = null; render(); }); });

// ---------- F8: tampilan (terang/gelap), PNG, cetak, kelola run ----------
// F14: tombol Tampilan (terang/gelap) ada di bilah atas yang sama dengan Studio; perilakunya di /shell/shell.js.

// PNG grafik: semua panel medium + legenda digambar ulang di kanvas putih >= 1600 px (tema terang apa pun tampilan layar).
var PNG_CSS = '.gl{stroke:#D9DCDD;stroke-width:1}.thr{stroke:#8E9496;stroke-width:1;stroke-dasharray:2 3}.tk{font:14px Arial,sans-serif;fill:#4A4F55}.te{text-anchor:end}.tm{text-anchor:middle}.ln{fill:none;stroke-linejoin:round;stroke-linecap:round}.w3{stroke-width:3}.w2{stroke-width:2}.d1{stroke-dasharray:6 4}.dot{stroke:#fff;stroke-width:1}';
function svgText(x, y, size, weight, fill, txt, anchor) { return '<text x="' + x + '" y="' + y + '" font-family="Arial,sans-serif" font-size="' + size + '" font-weight="' + weight + '" fill="' + fill + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + esc(txt) + '</text>'; }
function buildPngSvg() {
  var tmp = document.createElement('div'); tmp.innerHTML = D.media.filter(function (m) { return m.has; }).map(function (m) { return st.panelFn(m, ''); }).join('');   // F14: semua medium berdata (termasuk yang tersembunyi di tab)
  var arts = [].slice.call(tmp.querySelectorAll('article')).filter(function (a) { return a.querySelector('svg'); });
  if (!arts.length) return null;
  var comp = D.comps[st.comp], other = null; D.comp_order.forEach(function (k) { if (!other && k !== st.comp) other = D.comps[k]; });
  var W = 1800, M = 40, CW = (W - 3 * M) / 2, PH = CW * 250 / 400, CELL = PH + 96;
  var rows = Math.ceil(arts.length / 2), H = 150 + rows * (CELL + 24) + 40;
  var o = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><style>' + PNG_CSS + '</style><rect width="' + W + '" height="' + H + '" fill="#fff"/>';
  o += svgText(M, 52, 30, 700, '#202729', 'Compile profil disolusi: ' + D.product.name);
  o += svgText(M, 82, 16, 400, '#4A4F55', 'Pembanding aktif: ' + (comp ? comp.name + ' (' + comp.lot + ')' : '-') + '. Sumbu y: % terlarut rerata; sumbu x: menit. Garis putus-putus pada 85%. Dibuat ' + new Date().toISOString().slice(0, 10) + '.');
  var lx = M, ly = 116;
  if (comp) { o += '<line x1="' + lx + '" y1="' + ly + '" x2="' + (lx + 34) + '" y2="' + ly + '" stroke="#202729" stroke-width="4"/>' + svgText(lx + 42, ly + 5, 15, 400, '#202729', comp.name + ' (pembanding aktif)'); lx += 62 + 9 * (comp.name.length + 20); }
  if (other) { o += '<line x1="' + lx + '" y1="' + ly + '" x2="' + (lx + 34) + '" y2="' + ly + '" stroke="#666666" stroke-width="3" stroke-dasharray="6 4"/>' + svgText(lx + 42, ly + 5, 15, 400, '#202729', other.name + ' (pembanding lain)'); lx += 62 + 9 * (other.name.length + 18); }
  st.sel.forEach(function (k) {
    var r = runBy(k); if (!r) return; var sy = sty(k);
    o += '<path d="' + shapePath(sy.shape, 0, 0, 6) + '" transform="translate(' + (lx + 8) + ' ' + ly + ')" fill="' + sy.color + '" stroke="#fff"/><line x1="' + (lx + 18) + '" y1="' + ly + '" x2="' + (lx + 40) + '" y2="' + ly + '" stroke="' + sy.color + '" stroke-width="2"/>' + svgText(lx + 46, ly + 5, 15, 400, '#202729', r.code + (r.variant ? ' ' + r.variant : ''));
    lx += 66 + 9 * (r.code.length + (r.variant ? r.variant.length + 1 : 0));
  });
  arts.forEach(function (a, i) {
    var x = M + (i % 2) * (CW + M), y = 150 + Math.floor(i / 2) * (CELL + 24);
    o += svgText(x, y + 16, 20, 700, '#202729', a.querySelector('h3').textContent) + svgText(x, y + 38, 14, 400, '#4A4F55', (a.querySelector('h3').nextSibling || {}).textContent || '');
    o += '<rect x="' + x + '" y="' + (y + 48) + '" width="' + CW + '" height="' + PH + '" fill="#fff" stroke="#D9DCDD"/><svg x="' + x + '" y="' + (y + 48) + '" width="' + CW + '" height="' + PH + '" viewBox="0 0 400 250">' + a.querySelector('svg').innerHTML + '</svg>';
    var chips = [].map.call(a.querySelectorAll('.chip'), function (c) { return c.textContent.trim(); }).join('   ');
    o += svgText(x, y + 48 + PH + 24, 15, 600, '#202729', chips);
  });
  return { svg: o + '</svg>', w: W, h: H };
}
function downloadPng() {
  var b = D && buildPngSvg();
  if (!b) { toast('Belum ada grafik untuk diunduh: pilih produk yang sudah punya data.'); return; }
  var img = new Image();
  img.onload = function () {
    var cv = document.createElement('canvas'); cv.width = b.w; cv.height = b.h;
    var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, b.w, b.h); cx.drawImage(img, 0, 0, b.w, b.h);
    cv.toBlob(function (blob) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (D.product.name || 'grafik').replace(/[^\w .,()-]+/g, '_') + ' grafik.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      window.__lastPng = { w: b.w, h: b.h, bytes: blob.size };
    }, 'image/png');
  };
  img.onerror = function () { toast('Gambar PNG gagal dibuat di peramban ini.'); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(b.svg);
}
$('pngBtn').addEventListener('click', downloadPng);

// Cetak: SATU halaman A4 lanskap. Gaya cetak ada di /compiler/compiler-print.css (media="print"). Saat beforeprint berkas itu dinyalakan sebentar (media="all") agar tinggi isi
// diukur NYATA pada tata letak cetak (lebar rancangan 1120 px); skala = min(lebar halaman / 1240, tinggi halaman / tinggi isi). Matriks sangat panjang mengecilkan semuanya (grafik tetap >= 7 pt sampai sekitar 30 baris).
var PRINT_W = 1120, PAGE_W = 1062, PAGE_H = 725;   // A4 lanskap dikurangi margin 8 mm, px CSS 96 dpi (tinggi diberi sisa 8 px)
function apShort(r) { var a = apInfo(r).status; return a === 'disetujui' ? 'Disetujui (AD Manager)' : a === 'terverifikasi' ? 'Terverifikasi (AD Lead Scientist)' : 'Belum diverifikasi'; }
function printParts(fl, rows, comp) {
  var p = D.product, sel = st.sel.map(function (k) { return runBy(k); }).filter(Boolean), cnt = { belum: 0, terverifikasi: 0, disetujui: 0 };
  rows.forEach(function (r) { cnt[apInfo(r).status] = (cnt[apInfo(r).status] || 0) + 1; });
  $('printHead').innerHTML = '<div class="ph-row"><h1>' + esc($('dashTitle').textContent) + '</h1><span class="ph-date">Dicetak: <span id="phDate"></span></span></div>' +
    '<div class="ph-sub">' + (p.api ? 'API ' + esc(p.api) + ' \u00b7 ' : '') + (comp ? 'Pembanding aktif: ' + esc(comp.name) + ' (' + esc(comp.lot) + ')' : 'Belum ada produk pembanding') + ' \u00b7 ' + rows.length + ' batch di matriks \u00b7 Sumbu y: % terlarut rerata; sumbu x: menit; garis putus-putus 85%.</div>' +
    '<div class="ph-sub"><b>Status approval</b> (batch di grafik): ' + (sel.length ? sel.map(function (r) { return esc(r.key) + ': ' + esc(apShort(r)); }).join('; ') : 'tidak ada batch dicentang') + '. Seluruh matriks: ' + cnt.disetujui + ' disetujui, ' + cnt.terverifikasi + ' terverifikasi, ' + cnt.belum + ' belum diverifikasi.</div>';
  var top = fl.slice(0, 4);
  $('flagPrint').innerHTML = '<h2>Perlu dicek (' + fl.length + ')</h2>' + (top.length ? '<table><colgroup><col style="width:17%"><col style="width:9%"><col style="width:19%"><col></colgroup><tbody>' + top.map(function (f) { return '<tr><td><b>' + esc(f.batch) + '</b></td><td>' + esc(f.medium) + '</td><td>' + esc(f.type) + '</td><td>' + esc(f.text) + '</td></tr>'; }).join('') + '</tbody></table>' + (fl.length > top.length ? '<div class="fp-more">+ ' + (fl.length - top.length) + ' temuan lain: lihat Perlu dicek di layar.</div>' : '') : '<div class="fp-more">Tidak ada temuan.</div>');
}
function printFit() {
  var link = $('printCss'), d = $('dashboard'); if (!link || !D) return;
  link.media = 'all'; var root = document.documentElement; root.style.setProperty('--pz', '1');
  var dt = $('phDate'); if (dt) { var n = new Date(), z2 = function (x) { return (x < 10 ? '0' : '') + x; }; dt.textContent = n.getDate() + ' ' + MON[n.getMonth()] + ' ' + n.getFullYear() + ' ' + z2(n.getHours()) + ':' + z2(n.getMinutes()); }
  var H = d.scrollHeight || d.offsetHeight || 1, z = Math.min(1, PAGE_W / PRINT_W, PAGE_H / H);
  root.style.setProperty('--pz', z.toFixed(4)); window.__printFit = { height: H, zoom: z };
}
function printDone() { var link = $('printCss'); if (link) link.media = 'print'; document.documentElement.style.removeProperty('--pz'); }
window.addEventListener('beforeprint', printFit);
window.addEventListener('afterprint', printDone);
window.__udtPrintFit = printFit; window.__udtPrintDone = printDone;
$('printBtn').addEventListener('click', function () { window.print(); });

// Ubah, hapus, pulihkan run (penulis saja; pembaca tidak melihat tombolnya). Semua lewat API; jejak tercatat server.
function mgHead(it) { return '<div class="mg-run"><div class="hd"><b>' + esc(it.name) + '</b> <span class="chip" style="' + (it.p.valid ? 'background:var(--pharos-green-tint);color:var(--pharos-green-text)' : TONE.warn) + '">' + (it.p.valid ? 'Valid' : 'Tidak valid') + (it.p.held ? ', ditahan' : '') + '</span></div>'; }
function mgBody(key, mode, msg) {
  var row = runBy(key); if (!row) return '<p>Run ini sudah tidak tampil.</p>';
  var items = []; D.media.forEach(function (m) { if (row.prof[m.id]) items.push({ code: m.id, name: m.name, p: row.prof[m.id] }); });
  var h = (msg ? '<div role="status" style="margin:0 0 10px;padding:8px 10px;border-radius:var(--pharos-radius);background:var(--pharos-blue-tint);color:var(--pharos-blue-dark);font-size:13px">' + esc(msg) + '</div>' : '');
  h += '<div class="mg-note" style="margin:0 0 10px">Batch ' + esc(row.code) + (row.variant ? ' (varian ' + esc(row.variant) + ')' : '') + '. Run yang dihapus tidak hilang: bisa dipulihkan dan tercatat di jejak.</div>';
  h += '<label class="mg-field">Nama analis (wajib diketik, tercatat di jejak)<input id="mg-ana" maxlength="80" autocomplete="name" value="' + esc(anaStored()) + '"></label>';
  items.forEach(function (it) {
    var id = it.p.run_id, md = mode && mode.id === id ? mode.kind : null;
    h += mgHead(it);
    h += '<div class="mg-note">' + (it.p.date ? fdate(it.p.date) : 'tanggal kosong') + ' · ' + it.p.vessels + ' vessel' + (row.invalid[it.code] ? ' · alasan tidak valid: ' + esc(row.invalid[it.code]) : '') + (it.p.note ? ' · catatan: ' + esc(it.p.note) : '') + '</div>';
    if (md === 'edit') {
      h += '<div style="margin-top:10px"><label class="mg-field">Status<select id="mg-st"><option value="1"' + (it.p.valid ? ' selected' : '') + '>Valid</option><option value="0"' + (it.p.valid ? '' : ' selected') + '>Tidak valid</option></select></label>' +
        '<label class="mg-field">Alasan (wajib bila Tidak valid)<input id="mg-rs" maxlength="400" value="' + esc(row.invalid[it.code] || '') + '"></label>' +
        '<label class="mg-field">Catatan<textarea id="mg-nt" rows="2" maxlength="4000">' + esc(it.p.note || '') + '</textarea></label>' +
        '<label class="mg-field">Varian<input id="mg-vr" maxlength="100" value="' + esc(row.variant || '') + '"></label>' +
        '<label class="mg-field">Peran data (Uji = produk yang diuji; Pembanding = acuan f2)<select id="mg-role"><option value="uji"' + (it.p.role === 'pembanding' ? '' : ' selected') + '>Produk uji</option><option value="pembanding"' + (it.p.role === 'pembanding' ? ' selected' : '') + '>Produk pembanding</option></select></label>' +
        '<div style="display:flex;gap:8px"><button type="button" class="btn1" data-mg="save" data-id="' + id + '">Simpan perubahan</button><button type="button" class="btn2" data-mg="cancel">Batal</button></div></div>';
    } else if (md === 'del') {
      h += '<div style="margin-top:10px"><label class="mg-field">Alasan hapus (wajib)<input id="mg-rs" maxlength="400"></label><label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:0 0 10px"><input type="checkbox" id="mg-ok"> Ya, hapus run ini dari tampilan (bisa dipulihkan)</label>' +
        '<div style="display:flex;gap:8px"><button type="button" class="btn1" data-mg="delgo" data-id="' + id + '">Hapus run</button><button type="button" class="btn2" data-mg="cancel">Batal</button></div></div>';
    } else if (md === 'audit') {
      h += '<div id="mg-audit" style="margin-top:8px;font-size:13px">Memuat jejak…</div><div style="margin-top:8px"><button type="button" class="btn-s" data-mg="cancel">Tutup jejak</button></div>';
    } else {
      h += '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn-s" data-mg="edit" data-id="' + id + '">Ubah</button><button type="button" class="btn-s btn-d" data-mg="del" data-id="' + id + '">Hapus</button><button type="button" class="btn-s" data-mg="audit" data-id="' + id + '">Jejak</button></div>';
    }
    h += '</div>';
  });
  return h;
}
function openManage(key) {
  if (!runBy(key)) return;
  var cur = { key: key, mode: null, msg: '' };
  dialog('Kelola data uji ' + key, '<div id="mgv"></div>', [{ text: 'Tutup', value: true, primary: true }]);
  var box = $('mgv');
  function paint() { box.innerHTML = mgBody(cur.key, cur.mode, cur.msg); cur.msg = ''; if (cur.mode && cur.mode.kind === 'audit') loadAudit(cur.mode.id); }
  function loadAudit(id) {
    api('GET', '/api/runs/' + id + '/audit').then(function (r) {
      var el = $('mg-audit'); if (!el) return;
      var ev = (r.j && r.j.events) || [];
      el.innerHTML = ev.length ? ev.map(function (e) { return '<div style="padding:6px 0;border-bottom:1px solid var(--pharos-line)"><b>' + esc(e.action) + '</b> oleh ' + esc(e.analyst) + (e.account ? ' (akun ' + esc(e.account) + ')' : '') + ' · ' + esc(String(e.at_utc).slice(0, 16).replace('T', ' ')) + (e.reason ? ' · ' + esc(e.reason) : '') + (e.changes || []).map(function (c) { return '<div class="mg-note">' + esc(c.field) + ': ' + esc(c.old == null ? '-' : c.old) + ' → ' + esc(c.new == null ? '-' : c.new) + '</div>'; }).join('') + '</div>'; }).join('') : 'Belum ada perubahan tercatat.';
    });
  }
  function done(r, okMsg, close) {
    if (r.status >= 400) { cur.msg = (r.j.error || 'Gagal') + (r.j.details ? ': ' + r.j.details.join('; ') : ''); paint(); return; }
    cur.mode = null;
    reloadDash().then(function () { render(); if (close || !runBy(cur.key)) { var b = box.closest('[role="dialog"]'); if (b && b.parentNode) b.parentNode.remove(); return; } cur.msg = okMsg; paint(); });
  }
  box.addEventListener('input', function (e) { if (e.target && e.target.id === 'mg-ana') anaStore(e.target.value); });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mg]'); if (!b) return;
    var act = b.getAttribute('data-mg'), id = Number(b.getAttribute('data-id'));
    if (act === 'cancel') { cur.mode = null; paint(); return; }
    if (act === 'edit' || act === 'del' || act === 'audit') { cur.mode = { kind: act, id: id }; paint(); return; }
    needAna().then(function (ok) {
      if (!ok) { cur.msg = 'Isi nama analis (2 sampai 80 karakter) dulu.'; paint(); return; }
      if (act === 'save') {
        var row = runBy(cur.key), it = null; D.media.forEach(function (m) { if (row.prof[m.id] && row.prof[m.id].run_id === id) it = { code: m.id, p: row.prof[m.id] }; });
        var body = {}, valid = $('mg-st').value === '1', rs = $('mg-rs').value.trim(), nt = $('mg-nt').value.trim(), vr = $('mg-vr').value.trim();
        if (valid !== it.p.valid) body.is_valid = valid;
        if (!valid) { if (rs !== (row.invalid[it.code] || '')) body.invalid_reason = rs; if (!rs) { cur.msg = 'Status Tidak valid wajib beralasan.'; paint(); return; } }
        if (nt !== (it.p.note || '')) body.note = nt || null;
        if (vr !== (row.variant || '')) body.variant = vr;
        if ($('mg-role') && $('mg-role').value !== (it.p.role === 'pembanding' ? 'pembanding' : 'uji')) body.role = $('mg-role').value;
        if (!Object.keys(body).length) { cur.msg = 'Tidak ada perubahan.'; cur.mode = null; paint(); return; }
        api('PATCH', '/api/runs/' + id, body).then(function (r) { done(r, 'Perubahan disimpan dan tercatat di jejak.', 'variant' in body); });
      } else if (act === 'delgo') {
        var reason = $('mg-rs').value.trim();
        if (!reason) { cur.msg = 'Alasan hapus wajib diisi.'; paint(); return; }
        if (!$('mg-ok').checked) { cur.msg = 'Centang konfirmasi hapus dulu.'; paint(); return; }
        api('POST', '/api/runs/' + id + '/delete', { confirm: true, reason: reason }).then(function (r) { done(r, 'Run dihapus dari tampilan. Pulihkan lewat Run terhapus.'); });
      }
    });
  });
  paint();
}

// ---------- F27: status approval per batch (batch + varian) ----------
var APPR = {};
var AP_TXT = { belum: 'Belum diverifikasi', terverifikasi: 'Terverifikasi (AD Lead Scientist)', disetujui: 'Disetujui (AD Manager)' };
var AP_ACT = { verifikasi: 'Verifikasi (AD Lead Scientist)', setujui: 'Setujui (AD Manager)', batal: 'Batalkan status' };
function canAppr() { return ME && (ME.role === 'andev' || ME.role === 'admin'); }
function apKey(r) { return r.code + '\u0001' + (r.variant || ''); }
function apInfo(r) { return APPR[apKey(r)] || { status: 'belum' }; }
function loadAppr() {
  return api('GET', '/api/products/' + PID + '/approvals').then(function (r) {
    APPR = {}; if (r.status === 200) (r.j.approvals || []).forEach(function (a) { APPR[a.batch_no + '\u0001' + (a.variant || '')] = a; });
  });
}
function apCell(r) {
  var a = apInfo(r), tip = AP_TXT[a.status] + (a.officer_name && a.status !== 'belum' ? ' \u00b7 ' + a.officer_name : '') + (a.status_at ? ' \u00b7 ' + String(a.status_at).slice(0, 16).replace('T', ' ') + ' UTC' : '');
  return '<div role="cell" class="apc"><span class="apb ap-' + esc(a.status) + '" title="' + esc(tip) + '">' + esc(AP_TXT[a.status]) + '</span>' +
    (a.last_note ? '<span class="apn" title="' + esc(a.last_note) + '">Catatan: ' + esc(a.last_note) + '</span>' : '') +
    (canAppr() ? '<button type="button" class="btn-s mg-btn ap-btn" data-appr="' + esc(r.key) + '" aria-label="Kelola status approval ' + esc(r.key) + '">Kelola</button>' : '') + '</div>';
}
function openAppr(key) {
  var row = runBy(key); if (!row) return;
  var cur = { msg: '', hist: null, err: '' };
  dialog('Status approval ' + key, '<div id="apv">Memuat\u2026</div>', [{ text: 'Tutup', value: true, primary: true }]);
  var box = $('apv');
  function acts(status) {
    var l = [];
    if (ME.role === 'andev') { if (status === 'belum') l.push('verifikasi'); if (status === 'terverifikasi') l.push('setujui'); }
    if (status !== 'belum') l.push('batal');
    return l;
  }
  function paint() {
    var a = apInfo(row), l = acts(a.status);
    var h = (cur.msg ? '<div role="status" style="margin:0 0 10px;padding:8px 10px;border-radius:var(--pharos-radius);background:var(--pharos-blue-tint);color:var(--pharos-blue-dark);font-size:13px">' + esc(cur.msg) + '</div>' : '');
    h += '<div style="margin:0 0 10px">Status saat ini: <span class="apb ap-' + esc(a.status) + '">' + esc(AP_TXT[a.status]) + '</span></div>';
    h += '<div class="mg-note" style="margin:0 0 10px">Dicatat atas nama yang diketik: sistem tidak dapat membuktikan kewenangan pejabat dari akun bersama. Yang tersimpan: nama pejabat, jabatan, catatan, akun penindak, dan waktu. Bila data run batch ini berubah, dihapus, atau ditimpa, status otomatis kembali Belum diverifikasi (riwayat tetap). Menambah produk pembanding yang diketik tidak mengubah status; periksa f2 barunya dan batalkan status bila perlu diverifikasi ulang.</div>';
    if (l.length) {
      h += '<label class="mg-field">Tindakan<select id="ap-act">' + l.map(function (x) { return '<option value="' + x + '">' + esc(AP_ACT[x]) + '</option>'; }).join('') + '</select></label>' +
        '<label class="mg-field">Nama pejabat (wajib diketik)<input id="ap-name" maxlength="80" autocomplete="off"></label>' +
        '<label class="mg-field">Catatan (wajib saat membatalkan)<textarea id="ap-note" rows="2" maxlength="1000"></textarea></label>' +
        (cur.err ? '<div role="alert" style="color:var(--pharos-red);font-weight:600;margin:0 0 8px">' + esc(cur.err) + '</div>' : '') +
        '<button type="button" class="btn1" data-ap="go">Simpan tindakan</button>';
    } else h += '<div class="mg-note">Tidak ada tindakan yang tersedia untuk peran Anda pada status ini.</div>';
    h += '<h3 style="font-size:14px;margin:14px 0 6px">Riwayat</h3>' + (cur.hist === null ? 'Memuat\u2026' : cur.hist.length ? cur.hist.map(function (e) {
      return '<div style="padding:6px 0;border-bottom:1px solid var(--pharos-line);font-size:13px"><b>' + esc({ verifikasi: 'Verifikasi', setujui: 'Setujui', batal: 'Batalkan', reset_otomatis: 'Reset otomatis' }[e.action] || e.action) + '</b> \u2192 ' + esc(AP_TXT[e.to_status]) +
        (e.officer_name ? ' \u00b7 ' + esc(e.officer_name) + (e.officer_title ? ' (' + esc(e.officer_title) + ')' : '') : ' \u00b7 sistem') + ' \u00b7 ' + esc(String(e.at).slice(0, 16).replace('T', ' ')) + ' UTC' + (e.account ? ' \u00b7 akun ' + esc(e.account) : '') + (e.note ? '<div class="mg-note">Catatan: ' + esc(e.note) + '</div>' : '') + '</div>';
    }).join('') : '<div class="mg-note">Belum ada riwayat.</div>');
    box.innerHTML = h; cur.msg = '';
  }
  function loadH() {
    return api('GET', '/api/products/' + PID + '/approvals/history?batch=' + encodeURIComponent(row.code) + '&variant=' + encodeURIComponent(row.variant || '')).then(function (r) { cur.hist = r.status === 200 ? r.j.history : []; paint(); });
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ap]'); if (!b) return;
    var name = $('ap-name').value.trim(), note = $('ap-note').value.trim(), act = $('ap-act').value;
    if (name.length < 2) { cur.err = 'Nama pejabat wajib diketik (minimal 2 karakter).'; paint(); return; }
    if (act === 'batal' && !note) { cur.err = 'Catatan wajib saat membatalkan.'; paint(); return; }
    cur.err = '';
    api('POST', '/api/products/' + PID + '/approvals', { batch: row.code, variant: row.variant || '', action: act, officer_name: name, note: note || null }).then(function (r) {
      if (r.status >= 400) { cur.err = (r.j.error || 'Gagal') + (r.j.details ? ': ' + r.j.details.join('; ') : ''); paint(); return; }
      cur.msg = 'Tindakan tersimpan atas nama yang diketik.';
      loadAppr().then(function () { render(); return loadH(); });
    });
  });
  loadH();
}
function needAna() { return okAna().then(function (r) { return r.status === 200; }); }
function openRemoved() {
  dialog('Run terhapus', '<div id="rmv">Memuat…</div>', [{ text: 'Tutup', value: true, primary: true }]);
  var box = $('rmv'), msg = '';
  function paint(rows) {
    box.innerHTML = (msg ? '<div role="status" style="margin:0 0 10px;padding:8px 10px;border-radius:var(--pharos-radius);background:var(--pharos-blue-tint);color:var(--pharos-blue-dark);font-size:13px">' + esc(msg) + '</div>' : '') +
      '<label class="mg-field">Nama analis (wajib diketik, tercatat di jejak)<input id="mg-ana" maxlength="80" value="' + esc(anaStored()) + '"></label>' +
      (rows.length ? rows.map(function (x) {
        return '<div class="mg-run"><div class="hd"><b>' + esc(x.batch_no) + (x.variant ? ' ' + esc(x.variant) : '') + '</b> · ' + esc(x.medium_code) + '</div><div class="mg-note">' + (x.kind === 'hapus' ? 'Dihapus' : 'Ditimpa oleh run lain') + ' oleh ' + esc(x.analyst) + ' · ' + esc(String(x.at_utc).slice(0, 16).replace('T', ' ')) + ' · ' + esc(x.reason || '') + '</div>' +
          (x.restorable ? '<label class="mg-field" style="margin-top:8px">Alasan pulihkan (wajib)<input id="mg-rs-' + x.run_id + '" maxlength="400"></label><button type="button" class="btn-s" data-restore="' + x.run_id + '">Pulihkan</button>' : '<div class="mg-note">Tidak dapat dipulihkan dari sini.</div>') + '</div>';
      }).join('') : '<p style="margin:0">Tidak ada run terhapus.</p>');
  }
  function load() { api('GET', '/api/compiles/' + PID + '/removed').then(function (r) { paint((r.j && r.j.runs) || []); }); }
  box.addEventListener('input', function (e) { if (e.target && e.target.id === 'mg-ana') anaStore(e.target.value); });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-restore]'); if (!b) return;
    var id = b.getAttribute('data-restore'), reason = ($('mg-rs-' + id) || {}).value || '';
    needAna().then(function (ok) {
      if (!ok) { msg = 'Isi nama analis (2 sampai 80 karakter) dulu.'; load(); return; }
      if (!reason.trim()) { msg = 'Alasan pulihkan wajib diisi.'; load(); return; }
      api('POST', '/api/runs/' + id + '/restore', { reason: reason.trim() }).then(function (r) {
        msg = r.status === 200 ? 'Run dipulihkan dan tampil lagi di dashboard.' : ((r.j && r.j.error) || 'Gagal memulihkan');
        reloadDash().then(function () { render(); load(); });
      });
    });
  });
  load();
}
$('rmBtn').addEventListener('click', openRemoved);
document.addEventListener('click', function (e) { var b = e.target.closest('[data-manage]'); if (b) openManage(b.getAttribute('data-manage')); var a = e.target.closest('[data-appr]'); if (a) openAppr(a.getAttribute('data-appr')); });

// ---------- F29: hapus LUNAK produk + menu Produk terhapus ----------
function refreshProducts(selectId) {
  return api('GET', '/api/products').then(function (p) {
    PRODUCTS = p.j.products || [];
    var pick = PRODUCTS.filter(function (x) { return x.id === selectId; })[0] || PRODUCTS.filter(function (x) { return x.run_count > 0; })[0] || PRODUCTS[0];
    fillPicker(pick ? pick.id : null);
    if (pick) return selectProduct(pick.id);
    PID = null; D = null; INFO = null; try { sessionStorage.removeItem('udt_prod'); } catch (x) { /* abaikan */ }
    $('dashTitle').textContent = 'Compile profil disolusi'; $('dashApi').textContent = 'Belum ada produk.'; ['stats', 'matrix', 'panels', 'legend', 'flagBody', 'chartNote', 'notice'].forEach(function (i) { $(i).innerHTML = ''; }); $('mxTitle').textContent = 'Matriks f2'; route();
  });
}
function openDeleteProduct() {
  var prod = PRODUCTS.filter(function (x) { return x.id === PID; })[0]; if (!prod) return;
  var n = prod.run_count, err = '';
  dialog('Hapus produk', '<div id="dpv"></div>', [{ text: 'Batal', value: null }]);
  var box = $('dpv');
  function paint() {
    box.innerHTML = '<div role="alert" class="dp-warn"><b>' + esc(prod.name) + '</b> akan dihapus dari daftar produk bersama <b>' + n + ' run</b> data compile-nya (' + (n === 0 ? 'produk ini belum punya run' : 'semua medium, termasuk yang tidak valid') + ').</div>' +
      '<div class="mg-note" style="margin:0 0 10px">Ini hapus lunak: data tidak hilang dari basis data, hanya disembunyikan dari daftar, dashboard, dan ekspor. Admin (atau Anda sendiri) dapat memulihkannya lewat menu Produk terhapus; tercatat di jejak audit. Hapus permanen hanya oleh tim pengembang.</div>' +
      '<label class="mg-field">Nama analis (wajib diketik, tercatat di jejak)<input id="dp-ana" maxlength="80" autocomplete="name" value="' + esc(anaStored()) + '"></label>' +
      '<label class="mg-field">Alasan hapus (wajib)<textarea id="dp-rs" rows="2" maxlength="1000"></textarea></label>' +
      '<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:0 0 10px"><input type="checkbox" id="dp-ok"> Ya, hapus produk ini beserta ' + n + ' run dari tampilan (bisa dipulihkan)</label>' +
      (err ? '<div role="alert" style="color:var(--pharos-red);font-weight:600;margin:0 0 8px">' + esc(err) + '</div>' : '') +
      '<button type="button" class="btn1 btn-dbtn" data-dp="go">Hapus produk</button>';
  }
  paint();
  box.addEventListener('input', function (e) { if (e.target && e.target.id === 'dp-ana') anaStore(e.target.value); });
  box.addEventListener('click', function (e) {
    if (!e.target.closest('[data-dp="go"]')) return;
    var name = anaValid($('dp-ana').value), reason = $('dp-rs').value.trim(), keep = { ana: $('dp-ana').value, rs: $('dp-rs').value };
    function fail(m) { err = m; paint(); $('dp-ana').value = keep.ana; $('dp-rs').value = keep.rs; }
    if (!name) { fail('Ketik nama analis (2 sampai 80 karakter) dulu.'); return; }
    if (!reason) { fail('Alasan hapus wajib diisi.'); return; }
    if (!$('dp-ok').checked) { fail('Centang konfirmasi hapus dulu.'); return; }
    anaStore(name);
    api('POST', '/api/products/' + PID + '/delete', { confirm: true, reason: reason, expected_runs: n }).then(function (r) {
      if (r.status >= 400) { fail((r.j.error || 'Gagal menghapus') + (r.j.details ? ': ' + r.j.details.join('; ') : '')); return; }
      var b = document.querySelector('#dlgBtns button'); if (b) b.click();
      refreshProducts(null).then(function () { toast('Produk ' + prod.name + ' dan ' + r.j.run_count + ' run-nya disembunyikan. Pulihkan lewat menu Produk > Produk terhapus.'); });
    });
  });
}
function openDeletedProducts() {
  dialog('Produk terhapus', '<div id="dpl">Memuat\u2026</div>', [{ text: 'Tutup', value: true, primary: true }]);
  var box = $('dpl'), msg = '';
  function paint(rows) {
    box.innerHTML = (msg ? '<div role="status" style="margin:0 0 10px;padding:8px 10px;border-radius:var(--pharos-radius);background:var(--pharos-blue-tint);color:var(--pharos-blue-dark);font-size:13px">' + esc(msg) + '</div>' : '') +
      '<label class="mg-field">Nama analis (wajib diketik, tercatat di jejak)<input id="mg-ana" maxlength="80" value="' + esc(anaStored()) + '"></label>' +
      (rows.length ? rows.map(function (x) {
        return '<div class="mg-run"><div class="hd"><b>' + esc(x.name) + '</b> \u00b7 ' + x.run_count + ' run</div><div class="mg-note">Dihapus ' + esc(String(x.deleted_at || '').slice(0, 16).replace('T', ' ')) + ' UTC' + (x.deleted_by ? ' oleh ' + esc(x.deleted_by) : '') + (x.reason ? ' \u00b7 alasan: ' + esc(x.reason) : '') + '</div>' +
          '<label class="mg-field" style="margin-top:8px">Alasan pulihkan (wajib)<input id="dp-rs-' + x.id + '" maxlength="1000"></label><button type="button" class="btn-s" data-prestore="' + x.id + '">Pulihkan</button></div>';
      }).join('') : '<p style="margin:0">Tidak ada produk terhapus.</p>');
  }
  function load() { api('GET', '/api/products/deleted').then(function (r) { paint((r.j && r.j.products) || []); }); }
  box.addEventListener('input', function (e) { if (e.target && e.target.id === 'mg-ana') anaStore(e.target.value); });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-prestore]'); if (!b) return;
    var id = b.getAttribute('data-prestore'), reason = (($('dp-rs-' + id) || {}).value || '').trim();
    needAna().then(function (ok) {
      if (!ok) { msg = 'Isi nama analis (2 sampai 80 karakter) dulu.'; load(); return; }
      if (!reason) { msg = 'Alasan pulihkan wajib diisi.'; load(); return; }
      api('POST', '/api/products/' + id + '/restore', { reason: reason }).then(function (r) {
        msg = r.status === 200 ? 'Produk dipulihkan dan tampil lagi di daftar produk.' : ((r.j && r.j.error) || 'Gagal memulihkan');
        refreshProducts(PID).then(load);
      });
    });
  });
  load();
}

// ---------- formulir tambah data ----------
var TP = [0, 5, 10, 15, 20, 30, 45, 60], NV = 12, MAXTP = 9, previewSeq = 0, previewTimer = null, lastPrev = null, formReady = false;
function selVal(id) { var e = $(id); return e ? e.value : ''; }
function mediumInfo() { var c = selVal('f-med'); return INFO ? INFO.mediums.filter(function (m) { return m.code === c; })[0] : null; }
function todayISO() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function fillForm() {
  if (!isWriter() || !INFO) return;
  var fp = '<option value="' + PID + '">' + esc(INFO.product.name) + '</option>';
  PRODUCTS.forEach(function (p) { if (p.id !== PID) fp += '<option value="' + p.id + '">' + esc(p.name) + '</option>'; });
  fp += '<option value="__new">+ Produk baru\u2026</option>';
  $('f-prod').innerHTML = fp; $('f-prod').value = String(PID);
  var want = st.wantMed; st.wantMed = null;
  $('f-med').innerHTML = INFO.mediums.map(function (m) { return '<option value="' + esc(m.code) + '">' + esc(m.name) + (m.full_name && m.full_name !== m.name ? ' \u2014 ' + esc(shortDesc(m.full_name)) : '') + (m.in_product ? '' : ' (baru untuk produk ini)') + '</option>'; }).join('');
  var firstPH = INFO.mediums.filter(function (m) { return m.in_product; })[0];
  $('f-med').value = want || (firstPH ? firstPH.code : INFO.mediums[0].code);
  $('f-cmp').innerHTML = INFO.comparators.length ? INFO.comparators.map(function (c) { return '<option value="' + esc(c.lot) + '">' + esc(c.name) + ' \u00b7 ' + esc(c.lot) + '</option>'; }).join('') : '<option value="">(belum ada pembanding)</option>';
  if (!$('f-date').value) $('f-date').value = todayISO();
  if (!$('f-ana').value) $('f-ana').value = anaStored();   // F12: diingat per sesi, tetap bisa diubah
  mediumDerived(); buildGrid(); anaUpdate(); kindUpdate();
}
function shortDesc(s) { return String(s).replace(/\s*\(.*\)\s*$/, ''); }
function mediumDerived() {
  var m = mediumInfo(); $('f-vol').value = m && m.volume_text ? m.volume_text : '';
  $('f-app').value = m ? [m.apparatus, m.rpm_text].filter(Boolean).join(' \u00b7 ') : ''; $('f-met').value = m && m.method ? m.method : '';
}
// F26 (B): combobox = pilih dari daftar ATAU ketik bebas (nilai baru tersimpan sebagai teks). Daftar = nilai yang sudah ada pada semua produk (server: options).
var CBX = { 'f-vol': 'volume', 'f-app': 'apparatus', 'f-met': 'method' };
function cbOptions(id) { var o = (INFO && INFO.options && INFO.options[CBX[id]]) || [], cur = (mediumInfo() || {}), own = id === 'f-vol' ? cur.volume_text : id === 'f-met' ? cur.method : [cur.apparatus, cur.rpm_text].filter(Boolean).join(' \u00b7 '); return (own && o.indexOf(own) < 0 ? [own] : []).concat(o); }
var cbState = {};
function cbRender(id, filter) {
  var ul = $('lb-' + $(id).id.replace('f-', '')), all = cbOptions(id), q = (filter || '').toLowerCase(), list = q ? all.filter(function (x) { return x.toLowerCase().indexOf(q) >= 0; }) : all;
  cbState[id] = { list: list, active: -1 };
  ul.innerHTML = list.length ? list.map(function (x, i) { return '<li role="option" id="op-' + id + '-' + i + '" data-i="' + i + '" aria-selected="false" style="padding:8px 10px;cursor:pointer;border-radius:var(--pharos-radius);font-size:14px">' + esc(x) + '</li>'; }).join('') : '<li role="presentation" style="padding:8px 10px;color:var(--pharos-muted);font-size:13px">Tidak ada pilihan yang cocok. Teks yang diketik tetap dipakai.</li>';
}
function cbOpen(id, filter) { cbRender(id, filter); var ul = $('lb-' + id.replace('f-', '')); ul.hidden = false; $(id).setAttribute('aria-expanded', 'true'); }
function cbClose(id) { var ul = $('lb-' + id.replace('f-', '')); ul.hidden = true; $(id).setAttribute('aria-expanded', 'false'); $(id).removeAttribute('aria-activedescendant'); }
function cbMove(id, d) {
  var st2 = cbState[id], ul = $('lb-' + id.replace('f-', '')); if (!st2 || !st2.list.length) return;
  st2.active = (st2.active + d + st2.list.length) % st2.list.length;
  Array.prototype.forEach.call(ul.querySelectorAll('[role=option]'), function (li, i) { var on = i === st2.active; li.setAttribute('aria-selected', on ? 'true' : 'false'); li.style.background = on ? 'var(--pharos-blue-tint)' : ''; if (on) { $(id).setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } });
}
function cbPick(id, i) { var st2 = cbState[id]; if (!st2 || st2.list[i] === undefined) return; cbState[id].picking = true; $(id).value = st2.list[i]; $(id).dispatchEvent(new Event('input', { bubbles: true })); cbState[id].picking = false; cbClose(id); $(id).focus(); }
Object.keys(CBX).forEach(function (id) {
  var el = $(id), ul = $('lb-' + id.replace('f-', ''));
  el.addEventListener('keydown', function (e) {
    var open = !ul.hidden;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) cbOpen(id, ''); cbMove(id, 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (!open) cbOpen(id, ''); cbMove(id, -1); }
    else if (e.key === 'Enter') { if (open && cbState[id] && cbState[id].active >= 0) { e.preventDefault(); cbPick(id, cbState[id].active); } }
    else if (e.key === 'Escape') { if (open) { e.preventDefault(); e.stopPropagation(); cbClose(id); } }
    else if (e.key === 'Tab') cbClose(id);
  });
  el.addEventListener('input', function () { if (cbState[id] && cbState[id].picking) return; if (document.activeElement === el) cbOpen(id, el.value === '' ? '' : el.value); });
  el.addEventListener('blur', function () { setTimeout(function () { if (document.activeElement !== el && !ul.contains(document.activeElement)) cbClose(id); }, 120); });
  ul.addEventListener('mousedown', function (e) { var li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); cbPick(id, Number(li.getAttribute('data-i'))); } });
});
document.addEventListener('click', function (e) { var b = e.target.closest('[data-cb]'); if (!b) return; var id = 'f-' + b.getAttribute('data-cb'), ul = $('lb-' + b.getAttribute('data-cb')); if (ul.hidden) { cbOpen(id, ''); $(id).focus(); } else cbClose(id); });
['f-vol', 'f-app', 'f-met'].forEach(function (id) { $(id).addEventListener('input', schedulePreview); });
function readGrid() {
  var rows = [];
  for (var v = 0; v < NV; v++) { var r = []; for (var c = 1; c < TP.length; c++) { var el = $('g-' + v + '-' + c); r.push(el ? el.value : ''); } rows.push(r); }
  return rows;
}
function buildGrid(keep) {
  var old = keep || null, h = '<thead><tr><th scope="col" style="width:78px"></th>';
  TP.forEach(function (t) { h += '<th scope="col" style="' + TH_COL + '">' + (t === 0 ? '0' : t + "'") + '</th>'; });
  h += '</tr></thead><tbody>';
  for (var v = 0; v < NV; v++) {
    h += '<tr><th scope="row" style="padding:2px 8px;font-size:12.5px;font-weight:600;color:var(--pharos-slate);text-align:left;white-space:nowrap">Vessel ' + (v + 1) + '</th>';
    TP.forEach(function (t, c) {
      if (c === 0) h += '<td style="padding:2px 3px"><input value="0" readonly aria-label="Vessel ' + (v + 1) + ', menit 0" style="' + INP_ZERO + '"></td>';
      else h += '<td style="padding:2px 3px"><input id="g-' + v + '-' + c + '" data-v="' + v + '" data-c="' + c + '" inputmode="decimal" autocomplete="off" value="' + esc(old && old[v] && old[v][c] != null ? old[v][c] : '') + '" aria-label="Vessel ' + (v + 1) + ', menit ' + t + '" style="' + INP_OFF + '"></td>';
    });
    h += '</tr>';
  }
  [['avg', 'Rata-rata'], ['min', 'Min'], ['max', 'Maks'], ['rsd', 'RSD (%)']].forEach(function (s) {
    h += '<tr style="background:var(--pharos-white)"><th scope="row" style="padding:6px 8px;font-size:12.5px;font-weight:600;color:var(--pharos-slate);text-align:left">' + s[1] + '</th>';
    TP.forEach(function (t, c) { h += '<td id="s-' + s[0] + '-' + c + '" style="' + TD_STAT + '">' + (c === 0 ? (s[0] === 'rsd' ? '' : '0') : '') + '</td>'; });
    h += '</tr>';
  });
  $('grid').innerHTML = h + '</tbody>';
  styleInputs();
}
function numOf(s) {   // pembacaan angka entri (koma atau titik desimal); BUKAN rumus
  var t = String(s == null ? '' : s).trim(); if (t === '') return null;
  if (/\d[\s\u00a0]+\d/.test(t)) return NaN;   // F31 (F30-04): spasi di tengah angka ('1 7') ditandai, bukan diam-diam 17
  t = t.replace(/[\s\u00a0]/g, '');
  if (/^-?\d+,\d+$/.test(t)) t = t.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
function styleInputs() {
  var inputs = $('grid').querySelectorAll('input[data-v]');
  Array.prototype.forEach.call(inputs, function (el) { var n = numOf(el.value); el.style.cssText = (el.value.trim() === '' ? INP_OFF : (isNaN(n) ? INP_ON + ';border-color:var(--pharos-warn-ink);background:var(--pharos-yellow-tint)' : INP_ON)); });
}
function kindOf() { var r = document.querySelector('input[name="f-kind"]:checked'); return r ? r.value : 'uji'; }
function kindUpdate() {
  var pb = kindOf() === 'pembanding'; $('brandWrap').hidden = !pb; $('brandWrap').style.display = pb ? 'flex' : 'none'; $('f-cmp').disabled = pb;
  $('f-cmp').title = pb ? 'Tidak dipakai: data pembanding tidak dibandingkan dengan pembanding lain.' : '';
}
Array.prototype.forEach.call(document.querySelectorAll('input[name="f-kind"]'), function (r) { r.addEventListener('change', function () { kindUpdate(); schedulePreview(); }); });
$('f-brand').addEventListener('input', schedulePreview);
function collect() {
  var g = readGrid(), vessels = [], bad = 0;
  g.forEach(function (r, v) {
    var vals = r.map(function (x) { var n = numOf(x); if (n !== null && isNaN(n)) { bad++; return null; } return n; });
    if (vals.some(function (x) { return x !== null; })) vessels.push({ no: v + 1, values: vals });
  });
  return { bad: bad, body: { medium: selVal('f-med'), batch: selVal('f-batch').trim(), variant: selVal('f-var').trim(), test_date: selVal('f-date') || null, comparator: kindOf() === 'pembanding' ? null : (selVal('f-cmp') || null), kind: kindOf(), brand: kindOf() === 'pembanding' ? selVal('f-brand').trim() : undefined, timepoints: TP.slice(1), vessels: vessels, meta: { volume_text: selVal('f-vol').trim(), apparatus_text: selVal('f-app').trim(), method: selVal('f-met').trim() } } };
}
function schedulePreview() { clearTimeout(previewTimer); previewTimer = setTimeout(runPreview, 350); styleInputs(); }
function runPreview() {
  var c = collect(), seq = ++previewSeq;
  lastPrev = null;
  if (!c.body.vessels.length) { paintPreview(null, c); saveUpdate(); return; }
  var body = JSON.parse(JSON.stringify(c.body)); if (!body.batch) body.batch = '(batch belum diisi)'; if (body.kind === 'pembanding' && !body.brand) body.brand = '(merek belum diisi)';
  api('POST', '/api/products/' + PID + '/runs/preview', body).then(function (r) {
    if (seq !== previewSeq) return;
    if (r.status === 200) { lastPrev = r.j; paintPreview(r.j, c); } else paintPreview({ error: (r.j.details || [r.j.error || 'Pratinjau gagal']).join('; ') }, c);
    saveUpdate();
  });
}
function paintPreview(p, c) {
  var KB = { sim: ['var(--pharos-blue-tint)', 'var(--pharos-blue-dark)', 'Similar'], rap: ['var(--pharos-gray)', 'var(--pharos-slate)', 'Similar (sangat cepat)'], not: ['var(--pharos-red-tint)', 'var(--pharos-red)', 'Not Similar'] };
  for (var col = 1; col < TP.length; col++) ['avg', 'min', 'max', 'rsd'].forEach(function (k) { $('s-' + k + '-' + col).textContent = ''; });
  var checks = '';
  if (!p || p.error) {
    $('pvF2').textContent = '–'; $('pvBadge').style.display = 'none'; $('pvChart').innerHTML = ''; $('pvLegend').innerHTML = '';
    $('pvNote').textContent = p && p.error ? p.error : 'Pilih pembanding dan isi nilai vessel untuk melihat pratinjau f2.';
    if (c && c.bad) checks += '<li style="display:flex;gap:10px">' + warnIcon + '<span>' + c.bad + ' isian bukan angka (diabaikan).</span></li>';
    setChecks(checks); return;
  }
  p.times.forEach(function (t, i) { var col = TP.indexOf(t); if (col < 1) return; [['avg', p.stats.avg[i]], ['min', p.stats.min[i]], ['max', p.stats.max[i]], ['rsd', p.stats.rsd[i]]].forEach(function (z) { var td = $('s-' + z[0] + '-' + col); td.textContent = fmtR(z[1]); td.title = typeof z[1] === 'number' && isFinite(z[1]) ? 'Nilai penuh: ' + z[1].toFixed(4).replace('.', ',') : ''; }); });
  var f = p.f2, mi = mediumInfo(), medName = mi ? mi.name : '';
  if (f && f.langkah4 && f.langkah4.f2 !== null) {   // F17: pratinjau resmi = Langkah 4; hitung ulang tim n=3 hanya catatan
    var L = f.langkah4, k = KB[L.kind] || KB.not;
    $('pvF2').textContent = fmt(L.f2);
    var b = $('pvBadge'); b.style.display = 'inline-flex'; b.style.background = k[0]; b.style.color = k[1]; b.innerHTML = IC[L.kind].replace(/width="13" height="13"/, 'width="16" height="16"') + esc(k[2]);
    $('pvNote').textContent = 'f2 resmi (Langkah 4) terhadap ' + f.ref.name + ' (' + f.ref.lot + '), ' + medName + '. n = ' + L.n + ' titik (' + L.minutes.map(function (t) { return t + "'"; }).join(', ') + '); jumlah kuadrat selisih = ' + fmt(L.sumsq, 2) + '. ' + (L.reason || '') + (f.sheet && f.sheet.f2 !== null ? ' Pembanding: hitung ulang tim (n = ' + f.sheet.n + ') f2 ' + fmt(f.sheet.f2) + '.' : '');
    drawPreviewChart(f, c);
  } else {
    $('pvF2').textContent = '–'; $('pvBadge').style.display = 'none'; $('pvChart').innerHTML = ''; $('pvLegend').innerHTML = '';
    $('pvNote').textContent = c && c.body.kind === 'pembanding' ? 'Data pembanding: tidak ada f2 untuk pembanding sendiri. Setelah disimpan, data ini menjadi acuan f2 bagi produk uji pada medium yang sama.' : (f ? 'f2 belum dapat dihitung: butuh minimal 3 titik waktu yang terisi pada kedua profil.' : 'Belum ada pembanding untuk medium ini; run tetap bisa disimpan tanpa f2. Isi data pembanding lewat Jenis data: Produk pembanding.');
  }
  p.checks.forEach(function (x) { checks += '<li style="display:flex;gap:10px">' + (x.level === 'ok' ? okIcon : (x.level === 'warn' ? warnIcon : infoIcon)) + '<span>' + esc(x.text) + '</span></li>'; });
  (p.warnings || []).forEach(function (x) { checks += '<li style="display:flex;gap:10px">' + warnIcon + '<span>' + esc(x.message) + '</span></li>'; });
  if (c && c.bad) checks += '<li style="display:flex;gap:10px">' + warnIcon + '<span>' + c.bad + ' isian bukan angka (diabaikan).</span></li>';
  setChecks(checks);
}
function setChecks(html) {
  var ul = $('pvChecks'), first = $('anaWarn');
  while (ul.lastChild && ul.lastChild !== first) ul.removeChild(ul.lastChild);
  ul.insertAdjacentHTML('beforeend', html);
}
function drawPreviewChart(f, c) {
  var times = f.ref.times, maxT = times[times.length - 1] || 60;
  function x(t) { return (38 + t / maxT * 348).toFixed(1); } function y(v) { return (210 - Math.max(0, Math.min(110, v)) * 1.8).toFixed(1); }
  function poly(a) { var o = []; times.forEach(function (t, i) { if (a[i] !== null && a[i] !== undefined) o.push(x(t) + ',' + y(a[i])); }); return o.join(' '); }
  var s = '<svg viewBox="0 0 400 240" role="img" aria-label="Profil rerata run dan pembanding" style="width:100%;height:auto;display:block">';
  [0, 25, 50, 75, 100].forEach(function (v) { s += '<line x1="38" y1="' + y(v) + '" x2="386" y2="' + y(v) + '" stroke="#D9DCDD"/><text x="32" y="' + (parseFloat(y(v)) + 3.5).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#666666" font-family="Google Sans,Arial,sans-serif">' + v + '</text>'; });
  times.filter(function (t) { return t === 0 || t % 10 === 0 || t === 45; }).forEach(function (t) { s += '<text x="' + x(t) + '" y="228" text-anchor="middle" font-size="10.5" fill="#666666" font-family="Google Sans,Arial,sans-serif">' + t + '</text>'; });
  s += '<line x1="38" y1="' + y(85) + '" x2="386" y2="' + y(85) + '" stroke="#8E9496" stroke-dasharray="2 3"/>';
  s += '<polyline points="' + poly(f.ref.avg) + '" fill="none" stroke="#202729" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
  s += '<polyline points="' + poly(f.test_avg) + '" fill="none" stroke="#0064A2" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  times.forEach(function (t, i) { if (i > 0 && f.test_avg[i] !== null) s += '<circle cx="' + x(t) + '" cy="' + y(f.test_avg[i]) + '" r="3.6" fill="#0064A2" stroke="#FFFFFF"/>'; });
  $('pvChart').innerHTML = s + '</svg>';
  $('pvLegend').innerHTML = '<span style="display:inline-flex;align-items:center;gap:6px"><svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke="#202729" stroke-width="3" stroke-linecap="round"/></svg>' + esc(f.ref.name) + '</span><span style="display:inline-flex;align-items:center;gap:6px"><svg width="26" height="14" viewBox="0 0 26 14" aria-hidden="true"><line x1="1" y1="7" x2="25" y2="7" stroke="#0064A2" stroke-width="2" stroke-linecap="round"/><circle cx="13" cy="7" r="3.6" fill="#0064A2" stroke="#FFFFFF"/></svg>' + esc((INFO && INFO.test_brand ? INFO.test_brand.split(' ')[0] : 'Uji') + ' ' + (c.body.batch || '')) + '</span>';
}
// nama analis: wajib diketik (2 sampai 80 karakter); dikirim bersama tiap simpan
var ana = $('f-ana'), save = $('saveBtn'), aw = $('anaWarn');
function anaReason(v) {   // F26 (C): alasan ditulis dalam teks (bukan hanya warna kuning)
  var t = String(v == null ? '' : v).trim().replace(/ {2,}/g, ' '), n = Array.from(t).length;
  if (!t) return 'belum diisi';
  if (n < 2) return 'terlalu pendek (minimal 2 karakter)';
  if (n > 80) return 'terlalu panjang (maksimal 80 karakter, sekarang ' + n + ')';
  if (/[\u0000-\u001f\u007f-\u009f]/.test(t)) return 'berisi karakter kendali yang tidak diizinkan';
  return '';
}
var ANA_HELP = 'Ketik nama analis yang menguji sampel ini: nama orangnya, bukan akun masuk (Formdev/Andev). Wajib; 2 sampai 80 karakter. Nama ini tercatat di jejak.';
function anaUpdate() {
  var ok = !!anaValid(ana.value), why = anaReason(ana.value), hint = $('anaHint');
  ana.style.borderColor = ok ? 'var(--pharos-control)' : 'var(--pharos-warn-ink)'; ana.style.background = ok ? 'var(--pharos-white)' : 'var(--pharos-yellow-tint)';
  ana.setAttribute('aria-invalid', ok ? 'false' : 'true');
  if (hint) { hint.textContent = ok ? ANA_HELP : 'Kolom berwarna kuning karena nama analis ' + why + '. ' + ANA_HELP; hint.style.color = ok ? 'var(--pharos-muted)' : 'var(--pharos-warn-ink)'; }
  aw.innerHTML = ok ? okIcon + '<span>Nama analis terisi.</span>' : warnIcon + '<span><b>Nama analis ' + esc(why) + '.</b> Ketik nama analis yang menguji sampel ini (2 sampai 80 karakter); wajib sebelum run disimpan.</span>';
  saveUpdate();
}
function saveUpdate() {
  var c = collect().body, ok = !!anaValid(ana.value) && c.batch.length > 0 && c.vessels.length > 0 && (c.kind !== 'pembanding' || Array.from(c.brand || '').length >= 2) && !!lastPrev && !lastPrev.error && lastPrev.duplicate.status !== 'sama_persis';
  save.setAttribute('aria-disabled', ok ? 'false' : 'true');
  save.style.background = ok ? 'var(--pharos-blue)' : 'var(--pharos-control)'; save.style.color = ok ? 'var(--pharos-white)' : 'var(--pharos-slate)'; save.style.cursor = ok ? 'pointer' : 'not-allowed';
}
ana.addEventListener('input', function () { anaStore(ana.value); anaUpdate(); });
['f-batch', 'f-var', 'f-date', 'f-cmp'].forEach(function (id) { $(id).addEventListener('input', schedulePreview); $(id).addEventListener('change', schedulePreview); });
$('f-med').addEventListener('change', function () { mediumDerived(); schedulePreview(); });
$('grid').addEventListener('input', schedulePreview);
$('grid').addEventListener('keydown', function (e) {   // Enter turun satu vessel
  if (e.key !== 'Enter') return; var t = e.target; if (!t.getAttribute || t.getAttribute('data-v') === null) return;
  var n = $('g-' + (Number(t.getAttribute('data-v')) + 1) + '-' + t.getAttribute('data-c')); if (n) { e.preventDefault(); n.focus(); }
});
$('addTp').addEventListener('click', function () {
  if (TP.length >= MAXTP) { toast('Maksimum ' + MAXTP + ' titik waktu (termasuk 0).'); return; }
  var s = window.prompt('Menit titik waktu baru (angka lebih dari 0):', ''); if (s === null) return;
  var n = numOf(s);
  if (n === null || isNaN(n) || n <= 0 || n > 1440) { toast('Menit harus angka lebih dari 0.'); return; }
  if (TP.indexOf(n) >= 0) { toast('Titik waktu ' + n + ' menit sudah ada.'); return; }
  var g = readGrid(), oldTP = TP.slice();
  TP.push(n); TP.sort(function (a, b) { return a - b; });
  var keep = g.map(function (r) { var row = [0]; TP.forEach(function (t, c) { if (c === 0) return; var oi = oldTP.indexOf(t); row.push(oi > 0 ? r[oi - 1] : ''); }); return row; });
  buildGrid(keep); schedulePreview();
});
function downloadTemplate(url) {
  var btn = $('expBtn'), label = btn.textContent; btn.disabled = true; btn.textContent = 'Menyiapkan berkas...';
  fetch(url, { credentials: 'same-origin' }).then(function (r) {
    if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.error || 'Berkas belum bisa dibuat. Coba lagi, atau hubungi tim pengembang.'); });
    var note = r.headers.get('x-catatan-ekspor'), cd = r.headers.get('content-disposition') || '', m = /filename="([^"]+)"/.exec(cd);
    return r.blob().then(function (b) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = m ? m[1] : 'hasil'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      if (note) toast('Berkas sudah diunduh. Sebagian data tidak muat di template dan dilewati: ' + decodeURIComponent(note));
    });
  }).catch(function (err) { toast(err.message || 'Berkas belum bisa dibuat.'); }).then(function () { btn.disabled = false; btn.textContent = label; });
}
function toast(msg) { dialog('Perhatian', '<p style="margin:0">' + esc(msg) + '</p>', [{ text: 'Tutup', value: true, primary: true }]); }

// tab Isi manual / Tempel dari Excel / Impor sheet lama
Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (b) {
  b.addEventListener('click', function () {
    var name = b.getAttribute('data-tab');
    Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (x) { var on = x === b; x.className = 'tab' + (on ? ' on' : ''); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $('tabPaste').style.display = name === 'paste' ? 'flex' : 'none'; $('tabImport').style.display = name === 'import' ? 'flex' : 'none';
  });
});
$('pasteGo').addEventListener('click', function () {   // F26 (A): penguraian di compiler/paste.js (murni, diuji tests/33); klien hanya menaruh hasilnya ke tabel
  var msg = $('pasteMsg'), res = window.UDTPaste.parse($('pasteBox').value, TP, NV, MAXTP);
  if (!res.ok) { msg.style.color = 'var(--pharos-red)'; msg.textContent = res.error; return; }   // tabel TIDAK diubah bila tempelan ditolak
  msg.style.color = 'var(--pharos-muted)';
  if (res.info.explicit_minutes) TP = res.minutes.slice();   // kolom mengikuti baris menit pada tempelan
  var keep = []; for (var v = 0; v < NV; v++) { var row = [0]; for (var c = 1; c < TP.length; c++) row.push(''); keep.push(row); }
  res.rows.forEach(function (r) { TP.forEach(function (t, c) { if (c > 0 && r.cells[t] !== undefined) keep[r.no - 1][c] = r.cells[t]; }); });
  buildGrid(keep); schedulePreview();
  var nums = res.minutes.slice(1).map(function (t) { return t + "'"; }).join(', ');
  msg.textContent = res.info.vessels + ' vessel \u00d7 ' + res.info.points + ' titik waktu terbaca (' + nums + '), ' + res.info.filled + ' sel terisi. Isi tabel diganti persis sesuai tempelan' + (res.warnings.length ? '. Perhatian: ' + res.warnings.join(' ') : '. Periksa tabel di bawah, lalu Simpan ke database.');
});
// impor sheet lama
var impBuf = null;
$('impFile').addEventListener('change', function () { impBuf = null; $('impGo').disabled = true; $('impOut').textContent = ''; });
function impCall(dry) {
  var f = $('impFile').files[0]; if (!f) { $('impOut').textContent = 'Pilih berkas .xlsx dulu.'; return; }
  if (!dry && !anaValid(ana.value)) { $('impOut').innerHTML = '<span style="color:var(--pharos-red)">Ketik nama analis (di bagian Identitas run, 2 sampai 80 karakter) sebelum mengimpor.</span>'; return; }
  var go = function () { return f.arrayBuffer().then(function (buf) { var hd = { 'x-file-name': encodeURIComponent(f.name), 'x-analyst-name': encodeURIComponent(anaValid(ana.value) || ''), 'x-compile-id': String(PID || '') }; [['impP', 'x-product-name'], ['impS', 'x-strength'], ['impF', 'x-dosage-form']].forEach(function (x) { var v = $(x[0]).value.trim(); if (v) hd[x[1]] = encodeURIComponent(v); }); return api('POST', '/api/imports/xlsx' + (dry ? '?dry=1' : ''), null, { headers: hd, body: buf }); }); };
  var pre = dry ? Promise.resolve(true) : okAna().then(function (r) { return r.status === 200; });
  pre.then(function (ok) { if (!ok) { $('impOut').textContent = 'Nama analis belum valid.'; return null; } return go(); }).then(function (r) {
    if (!r) return;
    if (r.status >= 400) { $('impOut').innerHTML = '<div style="color:var(--pharos-red);font-weight:600">' + esc(r.j.error || 'Impor gagal') + '</div>' + (r.j.details && r.j.details.length ? '<ul style="margin:6px 0 0;padding-left:18px;color:var(--pharos-ink)">' + r.j.details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' : ''); return; }
    var j = r.j;
    if (j.kind === 'udt_calculation') {   // F26 (D): laporan UDT Studio (Calculation) masuk ke produk terpilih
      var ST = { baru: 'Baru', sama_persis: 'Sudah ada (sama persis, dilewati)', bentrok: 'Identitas sama, data beda: disimpan sebagai run ulang', terhapus: 'Pernah dihapus (dipulihkan)', ditimpa: 'Menimpa run lama', run_ulang: 'Disimpan sebagai run ulang' };
      var u = '<div style="font-weight:600">' + (dry ? 'Laporan UDT Studio terbaca (belum disimpan)' : 'Impor selesai') + '</div><div style="margin-top:4px">Berkas <b>' + esc(j.source_name) + '</b> adalah laporan UDT Studio (Calculation). Data masuk ke produk <b>' + esc(j.target.name) + '</b>' + (j.product_in_file && j.product_in_file.length ? ' (nama produk pada berkas: ' + esc(j.product_in_file.join(', ')) + ')' : '') + '.</div>';
      u += '<ul style="margin:6px 0 0;padding-left:18px">' + j.tabs.map(function (x) { return '<li>Tab ' + esc(x.tab) + ': ' + (x.role === 'reference' ? 'pembanding' : 'uji') + ' batch ' + esc(x.batch) + ', medium ' + esc(x.medium) + ', ' + x.vessels + ' vessel \u00d7 ' + x.points + ' titik. ' + esc(ST[x.status] || x.status) + '</li>'; }).join('');
      (j.comparisons || []).forEach(function (c) { u += '<li>f2 ' + esc(c.test) + ' terhadap ' + esc(c.ref) + ' (' + esc(c.medium) + '): ' + fmt(c.f2) + ' \u2014 ' + esc(c.conclusion || '') + '</li>'; });
      (j.notes || []).forEach(function (n) { u += '<li>' + esc(n) + '</li>'; });
      (j.warnings || []).slice(0, 5).forEach(function (w) { u += '<li>' + esc(w.message) + '</li>'; });
      $('impOut').innerHTML = u + '</ul>'; $('impGo').disabled = !dry;
      if (!dry) { api('GET', '/api/products').then(function (p) { PRODUCTS = p.j.products || PRODUCTS; fillPicker(PID); }); reloadDash().then(function () { st.fresh = null; return api('GET', '/api/products/' + PID); }).then(function (x) { if (x && x.j) INFO = x.j; }); }
      return;
    }
    var h = '<div style="font-weight:600">' + (dry ? 'Laporan pencocokan (belum disimpan)' : 'Impor selesai') + '</div><ul style="margin:6px 0 0;padding-left:18px"><li>Produk: ' + esc(j.compile && j.compile.title) + '</li><li>' + j.runs + ' run, ' + j.comparisons + ' perbandingan; f2 cocok ' + j.f2_cocok + ', tidak cocok ' + j.f2_tidak_cocok + '.</li>';
    if (j.tab_diabaikan && j.tab_diabaikan.length) h += '<li>Tab diabaikan: ' + esc(j.tab_diabaikan.join(', ')) + '</li>';
    if (j.ditahan) h += '<li>' + j.ditahan + ' blok ditahan (dicatat).</li>';
    (j.warnings || []).slice(0, 5).forEach(function (w) { h += '<li>' + esc(w.message) + '</li>'; });
    $('impOut').innerHTML = h + '</ul>'; $('impGo').disabled = !dry;
    if (!dry) { api('GET', '/api/products').then(function (p) { PRODUCTS = p.j.products || PRODUCTS; fillPicker(PID); }); reloadDash().then(function () { st.fresh = null; }); }
  });
}
$('impDry').addEventListener('click', function () { impCall(true); });
$('impGo').addEventListener('click', function () { impCall(false); });

// produk baru lewat konfirmasi
$('f-prod').addEventListener('change', function () {
  var v = $('f-prod').value;
  if (v === '__new') { newProduct().then(function (id) { if (id) selectProduct(id); else $('f-prod').value = String(PID); }); return; }
  selectProduct(Number(v));
});
function newProduct() {
  if (!anaValid(ana.value)) { toast('Ketik nama analis dulu (2 sampai 80 karakter) sebelum membuat produk baru.'); return Promise.resolve(null); }
  var fld = function (id, lab, ph) { return '<div style="display:flex;flex-direction:column;gap:4px;margin-top:8px"><label for="' + id + '" style="font-size:12px;font-weight:600;color:var(--pharos-slate)">' + lab + '</label><input id="' + id + '" placeholder="' + ph + '" autocomplete="off" style="height:40px;padding:0 10px;border:1px solid var(--pharos-control);border-radius:var(--pharos-radius);font-size:14px"></div>'; };
  var read = function (box) { var g = function (id) { return box.querySelector('#' + id).value.trim(); }; return { product_name: g('np-n'), strength: g('np-s'), dosage_form: g('np-f'), api: g('np-a'), project_code: g('np-c') }; };
  return dialog('Produk baru', '<div style="font-size:12.5px;color:var(--pharos-muted)">Isi sesuai nama di sheet. Aplikasi memeriksa produk serupa sebelum membuat. Produk baru langsung bisa diisi data uji, data pembanding, dan metode analisis di Tambah data run, tanpa unggah ke Studio.</div>' + fld('np-n', 'Nama produk', 'Nama produk') + fld('np-s', 'Kekuatan', 'Kekuatan') + fld('np-f', 'Bentuk sediaan', 'Bentuk sediaan') + fld('np-a', 'Zat aktif (opsional)', '') + fld('np-c', 'Kode project (opsional)', ''), [{ text: 'Batal', value: null }, { text: 'Periksa dan buat', value: 'ok', primary: true }], read).then(function (v) {
    var d = dialog.last; if (v !== 'ok') return null;
    if (!d.product_name || !d.strength || !d.dosage_form) { toast('Nama produk, kekuatan, dan bentuk sediaan wajib diisi.'); return null; }
    var q = '/api/products/match?product=' + encodeURIComponent(d.product_name) + '&strength=' + encodeURIComponent(d.strength) + '&form=' + encodeURIComponent(d.dosage_form) + '&code=' + encodeURIComponent(d.project_code || '');
    return api('GET', q).then(function (m) {
      var cands = (m.j && m.j.candidates) || [];
      var ask = cands.length ? dialog('Produk serupa sudah ada', '<div style="font-size:13.5px">' + cands.map(function (x) { return '<div style="margin-top:6px"><b>' + esc(x.title) + '</b> <span style="color:var(--pharos-muted)">(cocok lewat ' + esc(x.matched_by) + ')</span></div>'; }).join('') + '<div style="margin-top:10px;color:var(--pharos-muted)">Aplikasi tidak menggabungkan otomatis. Pakai produk yang ada, atau tetap buat produk baru.</div></div>', [{ text: 'Batal', value: null }, { text: 'Tetap buat produk baru', value: 'baru' }, { text: 'Pakai produk yang ada', value: 'pakai', primary: true }]) : Promise.resolve('baru');
      return ask.then(function (c) {
        if (c === 'pakai') return cands[0].compile_id;
        if (c !== 'baru') return null;
        return okAna().then(function () { return api('POST', '/api/products', d); }).then(function (r) {
          if (r.status !== 201) { toast(r.j.error || 'Produk baru gagal dibuat.'); return null; }
          return api('GET', '/api/products').then(function (p) { PRODUCTS = p.j.products || PRODUCTS; fillPicker(r.j.compile_id); return r.j.compile_id; });
        });
      });
    });
  });
}

// simpan ke database
save.addEventListener('click', function () { if (save.getAttribute('aria-disabled') === 'false') doSave(); });
function doSave() {   // F31 (F30-02): untuk pembanding, muat status approval dulu agar peringatan akurat
  if (collect().body.kind !== 'pembanding') return doSave2();
  loadAppr().then(doSave2, doSave2);
}
function apprWarn(c) {   // F31: pembanding yang diketik tidak mereset approval (pemicu hanya pada baris comparison), jadi beri tahu analis
  if (c.kind !== 'pembanding' || !D) return '';
  var out = [];
  D.runs.forEach(function (r) { if (r.comp) return; var s = apInfo(r).status; if (s === 'terverifikasi' || s === 'disetujui') out.push('<div>Batch ' + esc(r.key) + ' sudah ' + (s === 'disetujui' ? 'disetujui' : 'diverifikasi') + '; angka f2 baru muncul setelah pembanding ini ditambahkan. Batalkan status bila perlu diverifikasi ulang.</div>'); });
  return out.length ? '<div class="apwarn" role="note" style="margin-top:10px;padding:10px 12px;border-radius:var(--pharos-radius);background:var(--pharos-yellow-tint);color:var(--pharos-warn-ink)">' + out.join('') + '</div>' : '';
}
function doSave2() {
  var c = collect().body, mi = mediumInfo(), prev = lastPrev, name = anaValid(ana.value);
  var f = prev.f2 && prev.f2.langkah4;
  var sum = '<div style="font-size:13.5px"><div><b>' + esc(INFO.product.name) + '</b>' + (c.kind === 'pembanding' ? ' <span style="font-size:12px;background:var(--pharos-ink);color:var(--pharos-white);border-radius:var(--pharos-radius);padding:1px 6px">PEMBANDING: ' + esc(c.brand) + '</span>' : '') + ', batch <b>' + esc(c.batch) + '</b>' + (c.variant ? ' (' + esc(c.variant) + ')' : '') + ', ' + esc(mi ? mi.name : '') + '</div>' +
    '<div style="margin-top:6px">Vessel terisi: ' + prev.n_vessels + ' \u00b7 titik waktu: ' + c.timepoints.length + (f && f.f2 !== null ? ' \u00b7 f2 ' + fmt(f.f2) + ' (' + esc(KT[f.kind]) + ') terhadap ' + esc(prev.comparator.name) : ' \u00b7 tanpa f2') + '</div>' +
    '<div style="margin-top:6px">Analis: <b>' + esc(name) + '</b></div>' +
    apprWarn(c) +
    (prev.duplicate.status === 'bentrok' ? '<div style="margin-top:10px;padding:10px 12px;border-radius:var(--pharos-radius);background:var(--pharos-yellow-tint);color:var(--pharos-warn-ink)"><b>Identitas run sudah ada</b> dengan nilai yang berbeda. Pilih tindakan.</div>' : '') + '</div>';
  var btns = prev.duplicate.status === 'bentrok'
    ? [{ text: 'Batal', value: null }, { text: 'Simpan sebagai run ulang', value: 'ulang' }, { text: 'Timpa run lama', value: 'timpa', primary: true }]
    : [{ text: 'Batal', value: null }, { text: 'Simpan ke database', value: 'simpan', primary: true }];
  dialog('Konfirmasi simpan', sum, btns).then(function (choice) {
    if (!choice) return;
    save.setAttribute('aria-disabled', 'true');
    okAna().then(function (a) {
      if (a.status !== 200) { toast(a.j.error || 'Nama analis belum valid.'); saveUpdate(); return null; }
      var key = JSON.stringify([PID, c, choice]);
      var pid = pushIdFor(key);
      var body = JSON.parse(JSON.stringify(c)); body.push_id = pid; if (choice === 'ulang' || choice === 'timpa') body.decision = choice;
      return api('POST', '/api/products/' + PID + '/runs', body);
    }).then(function (r) {
      if (!r) return;
      if (r.status === 200 || r.status === 201) {
        st.fresh = { batch: c.batch, key: c.variant ? c.batch + ' ' + c.variant : c.batch, mid: c.medium, medName: mi ? mi.name : '', f2: r.j.f2_langkah4, kind: r.j.kind_langkah4, ana: name };
        var sk = st.fresh.key; resetForm();
        reloadDash().then(function () { var i = st.sel.indexOf(sk); if (i < 0) { st.sel = [sk].concat(st.sel).slice(0, 4); } api('GET', '/api/products/' + PID).then(function (x) { INFO = x.j; location.hash = '#dashboard'; route(); }); });
      } else { toast((r.j.error || 'Simpan gagal') + (r.j.details ? ': ' + r.j.details.join('; ') : '')); saveUpdate(); }
    });
  });
}
function pushIdFor(key) {   // push_id tetap untuk isi yang sama, sehingga klik ganda atau ulang aman (idempoten)
  var k = 'udt_f6_push_' + key.length + '_' + hash32(key), v = null;
  try { v = sessionStorage.getItem(k); if (!v) { v = uuid(); sessionStorage.setItem(k, v); } } catch (e) { v = v || uuid(); }
  return v;
}
function hash32(s) { var h = 5381, i; for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(16); }
function resetForm() { $('f-batch').value = ''; $('f-var').value = ''; TP = [0, 5, 10, 15, 20, 30, 45, 60]; buildGrid(); lastPrev = null; paintPreview(null, null); }

// ---------- rute ----------
function route() {
  if (!ME) return;
  var h = location.hash.replace('#', '') || 'dashboard';
  if (['form', 'dashboard', 'users'].indexOf(h) < 0) h = 'dashboard';
  if (h === 'form' && !isWriter()) h = 'dashboard';
  if (h === 'users' && !isAdmin()) h = 'dashboard';
  showView(h);
  [['navF', 'form'], ['navD', 'dashboard']].forEach(function (x) { var el = $(x[0]); el.className = h === x[1] ? 'on' : ''; if (h === x[1]) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); });
  if (h === 'users') loadUsers();
  if (h === 'dashboard' && D) render();
  if (h === 'form') { fillForm(); schedulePreview(); }
  window.scrollTo(0, 0);
}
// ---------- panel Pengguna (admin) ----------
var ROLE_OPT = ['pembaca', 'formdev', 'andev', 'admin'];
function loadUsers() {
  api('GET', '/api/admin/users').then(function (r) {
    if (r.status !== 200) { $('usList').textContent = r.j.error || 'Gagal memuat.'; return; }
    $('usList').innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>' + ['Nama', 'Email', 'Peran', 'Status', 'Masuk terakhir', 'Tindakan'].map(function (h) { return '<th scope="col" style="text-align:left;padding:6px 8px;border-bottom:1px solid var(--pharos-line);color:var(--pharos-slate)">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      r.j.users.map(function (u) {
        var me = u.user_id === ME.user_id;
        return '<tr><td style="padding:6px 8px;border-bottom:1px solid var(--pharos-line)">' + esc(u.display_name) + (me ? ' (Anda)' : '') + '</td><td style="padding:6px 8px;border-bottom:1px solid var(--pharos-line)">' + esc(u.email) + '</td>' +
          '<td style="padding:6px 8px;border-bottom:1px solid var(--pharos-line)"><select data-uid="' + u.user_id + '" data-act="role" aria-label="Peran ' + esc(u.display_name) + '"' + (me ? ' disabled' : '') + '>' + ROLE_OPT.map(function (o) { return '<option' + (o === u.role ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></td>' +
          '<td style="padding:6px 8px;border-bottom:1px solid var(--pharos-line)">' + (u.is_active ? 'aktif' : 'nonaktif') + (u.must_change_password ? ' · sandi sementara' : '') + '</td>' +
          '<td style="padding:6px 8px;border-bottom:1px solid var(--pharos-line)">' + (u.last_login_at ? esc(String(u.last_login_at).slice(0, 16).replace('T', ' ')) : '–') + '</td>' +
          '<td style="padding:6px 8px;border-bottom:1px solid var(--pharos-line);white-space:nowrap"><button type="button" data-uid="' + u.user_id + '" data-act="reset" style="min-height:36px">Setel ulang sandi</button> <button type="button" data-uid="' + u.user_id + '" data-act="toggle" data-on="' + (u.is_active ? '0' : '1') + '" style="min-height:36px"' + (me ? ' disabled' : '') + '>' + (u.is_active ? 'Nonaktifkan' : 'Aktifkan') + '</button></td></tr>';
      }).join('') + '</tbody></table>';
  });
}
function showTemp(title, u, temp) {
  return dialog(title, '<p>' + esc(u.display_name) + ' (' + esc(u.email) + ')</p><p>Kata sandi sementara (<b>hanya tampil sekali</b>, salin sekarang; pengguna wajib menggantinya saat masuk pertama):</p><p style="font-family:monospace;font-size:18px;user-select:all;background:var(--pharos-gray-soft);padding:10px;border-radius:var(--pharos-radius)">' + esc(temp) + '</p>', [{ text: 'Sudah saya catat', value: 1, primary: true }]);
}
$('usList').addEventListener('click', function (e) {
  var b = e.target.closest('button[data-act]'); if (!b) return; var id = Number(b.getAttribute('data-uid'));
  if (b.getAttribute('data-act') === 'reset') api('PATCH', '/api/admin/users/' + id, { reset_password: true }).then(function (r) { if (r.status === 200) showTemp('Kata sandi sementara baru', r.j.user, r.j.temporary_password); else toast(r.j.error || 'Gagal.'); loadUsers(); });
  if (b.getAttribute('data-act') === 'toggle') api('PATCH', '/api/admin/users/' + id, { is_active: b.getAttribute('data-on') === '1' }).then(function (r) { if (r.status !== 200) toast(r.j.error || 'Gagal.'); loadUsers(); });
});
$('usList').addEventListener('change', function (e) {
  var s = e.target; if (s.getAttribute('data-act') !== 'role') return;
  api('PATCH', '/api/admin/users/' + Number(s.getAttribute('data-uid')), { role: s.value }).then(function (r) { if (r.status !== 200) toast(r.j.error || 'Gagal.'); loadUsers(); });
});
$('usForm').addEventListener('submit', function (e) {
  e.preventDefault();
  api('POST', '/api/admin/users', { email: $('us-em').value, display_name: $('us-nm').value, role: $('us-rl').value }).then(function (r) {
    if (r.status === 201) { $('usForm').reset(); showTemp('Akun dibuat', r.j.user, r.j.temporary_password); loadUsers(); } else $('us-er').textContent = (r.j.error || 'Gagal') + (r.j.details ? ': ' + r.j.details.join('; ') : '');
  });
});
window.addEventListener('hashchange', route);
window.__udt = { state: st, route: route, render: render };
buildGrid();
boot();
})();
