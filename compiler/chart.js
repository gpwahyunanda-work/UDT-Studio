/* F28: logika murni grafik Compiler (tanpa DOM): skala sumbu, penggabungan menit, urutan dan isi tooltip, sorotan batch, warna.
   Dimuat compiler/app.js dan diuji di tests/39. Tidak ada perhitungan farmasi di sini; hanya penyajian nilai yang sudah dihitung server. */
(function (g) {
'use strict';
var BG = '#FFFFFF';   // latar area plot (SVG putih di tema terang maupun gelap)
var Y_DEFAULT = 125, X_MIN_GAP = 22;

function fin(x) { return typeof x === 'number' && isFinite(x); }
function hexOk(s) {   // '#abc' atau '#aabbcc' -> '#AABBCC'; selain itu ''
  var t = String(s == null ? '' : s).trim(), m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(t); if (!m) return '';
  var h = m[1]; if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
  return '#' + h.toUpperCase();
}
function rgb(h) { h = hexOk(h).slice(1); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function hex2(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? '0' : '') + n.toString(16).toUpperCase(); }
function lum(h) { var c = rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function contrast(a, b) { var x = lum(a), y = lum(b), hi = Math.max(x, y), lo = Math.min(x, y); return (hi + 0.05) / (lo + 0.05); }
function fixColor(hex, bg) {   // kontras garis >= 3:1 terhadap latar; bila kurang, digelapkan bertahap (rona tetap)
  var h = hexOk(hex); bg = hexOk(bg) || BG; if (!h) return null;
  if (contrast(h, bg) >= 3) return { hex: h, adjusted: false };
  var c = rgb(h);
  for (var i = 1; i <= 40; i++) { var f = 1 - i * 0.025, n = '#' + hex2(c[0] * f) + hex2(c[1] * f) + hex2(c[2] * f); if (contrast(n, bg) >= 3) return { hex: n, adjusted: true }; }
  return { hex: '#000000', adjusted: true };
}
// Palet aman buta warna (dasar Okabe-Ito, rona dipertahankan, digelapkan seperlunya agar >= 3:1 pada putih).
var PALETTE = [
  { name: 'Biru', hex: '#0072B2' }, { name: 'Jingga tua', hex: '#C05600' }, { name: 'Hijau kebiruan', hex: '#007F5F' }, { name: 'Magenta', hex: '#A8467F' },
  { name: 'Biru langit tua', hex: '#2A7DB0' }, { name: 'Kuning tua', hex: '#8A6A00' }, { name: 'Abu tua', hex: '#595F6B' }, { name: 'Merah', hex: '#C62828' }
];

// ---- sumbu y: maksimum 125 (kelipatan 25); naik otomatis bila ada nilai di atasnya ----
function niceYMax(vals) {
  var m = 0; (vals || []).forEach(function (v) { if (fin(v) && v > m) m = v; });
  return m <= Y_DEFAULT ? Y_DEFAULT : Math.ceil(m / 25) * 25;
}
function yTicks(ymax) { var step = ymax > 250 ? 50 : 25, o = []; for (var v = 0; v <= ymax + 1e-9; v += step) o.push(v); return o; }

// ---- sumbu x: gabungan menit semua deret yang digambar pada satu medium ----
function unionIdx(avgs, TM) {   // indeks TM yang punya nilai pada >= 1 deret; indeks 0 (menit 0) selalu ada
  var o = [];
  (TM || []).forEach(function (t, i) { if (i === 0 || (avgs || []).some(function (a) { return a && a[i] !== null && a[i] !== undefined && fin(a[i]); })) o.push(i); });
  return o;
}
function xFrac(t, maxT) { return maxT > 0 ? t / maxT : 0; }
function thinTicks(minutes, maxT, pw, minGap) {   // label sumbu yang tidak berdesakan; 0 dan menit terakhir selalu ada
  minGap = minGap || X_MIN_GAP; var out = [], lastX = -1e9;
  (minutes || []).forEach(function (t, i) {
    var x = xFrac(t, maxT) * pw, isLast = i === minutes.length - 1;
    if (x - lastX >= minGap) { out.push(t); lastX = x; }
    else if (isLast) { while (out.length > 1 && x - xFrac(out[out.length - 1], maxT) * pw < minGap) out.pop(); out.push(t); }
  });
  return out;
}
function nearestIdx(minutes, maxT, frac) {   // frac 0..1 = posisi kursor pada lebar plot; mengembalikan indeks pada 'minutes'
  var best = 0, bd = Infinity; (minutes || []).forEach(function (t, i) { var d = Math.abs(xFrac(t, maxT) - frac); if (d < bd) { bd = d; best = i; } });
  return best;
}

// ---- tooltip: pembanding dulu (aktif lalu lain), lalu batch urut kode ----
function cmpText(a, b) { return String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' }); }
function orderSeries(series) {
  var rank = { comp: 0, other: 1, batch: 2 };
  return (series || []).slice().sort(function (a, b) {
    if (rank[a.kind] !== rank[b.kind]) return rank[a.kind] - rank[b.kind];
    if (a.kind !== 'batch') return 0;
    return cmpText(a.code || '', b.code || '') || cmpText(a.variant || '', b.variant || '') || cmpText(a.key || '', b.key || '');
  });
}
function tooltipRows(series, ti, minute, fmtv) {   // ti = indeks TM; nilai kosong = '-' (bukan 0)
  fmtv = fmtv || function (x) { return String(x); };
  return { title: 'Menit ' + minute, rows: orderSeries(series).map(function (s) {
    var v = s.avg ? s.avg[ti] : null, has = v !== null && v !== undefined && fin(v);
    return { kind: s.kind, key: s.key, label: s.label, color: s.color, shape: s.shape, dash: !!s.dash, text: has ? fmtv(v) + '%' : '-', has: has };
  }) };
}
function ariaText(tt) { return tt.title + ': ' + tt.rows.map(function (r) { return r.label + ' ' + r.text; }).join('; '); }
function placeTip(ax, plotW, plotH, tw, th, gap) {   // ax = x garis penuntun (px dalam plot); balik ke kiri bila melewati tepi kanan; tepat di tepi bila tidak muat
  gap = gap == null ? 12 : gap; var flipped = false, left = ax + gap;
  if (left + tw > plotW) { left = ax - gap - tw; flipped = true; }
  if (left < 0) left = 0;
  var top = Math.max(0, Math.min(plotH - th, 8));
  return { left: Math.round(left), top: Math.round(top), flipped: flipped };
}

// ---- sorotan batch ----
function lineStyle(kind, key, hl) {   // opacity dan pengali tebal garis
  if (!hl) return { opacity: 1, w: 1 };
  if (kind === 'batch') return key === hl ? { opacity: 1, w: 1.8 } : { opacity: 0.2, w: 1 };
  return { opacity: 0.55, w: 1 };     // pembanding/originator tetap terbaca
}

// ---- warna per pengguna (localStorage per produk + batch) ----
function colorKey(pid, key) { return 'udt_f28_color:' + pid + ':' + key; }

g.UDTChart = { BG: BG, PALETTE: PALETTE, hexOk: hexOk, contrast: contrast, fixColor: fixColor, niceYMax: niceYMax, yTicks: yTicks, unionIdx: unionIdx, xFrac: xFrac, thinTicks: thinTicks, nearestIdx: nearestIdx,
  orderSeries: orderSeries, tooltipRows: tooltipRows, ariaText: ariaText, placeTip: placeTip, lineStyle: lineStyle, colorKey: colorKey };
})(typeof window !== 'undefined' ? window : globalThis);
