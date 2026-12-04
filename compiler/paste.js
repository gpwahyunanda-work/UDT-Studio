/* F26 (A): penguraian tempelan Excel untuk grid % terlarut. Murni (tanpa DOM, tanpa perhitungan farmasi), dimuat oleh compiler/app.js dan diuji di tests/33.
   Aturan: grid = persis baris tempelan; kolom mengikuti baris menit; tidak ada geser, tidak ada tumpah; bila jumlah kolom tidak cocok -> galat jelas, tidak menebak. */
(function (g) {
'use strict';
function innerSpace(t) { return /\d[\s\u00a0]+\d/.test(String(t)); }
function numOf(s) {   // koma atau titik desimal; bukan rumus
  var t = String(s == null ? '' : s).trim(); if (t === '') return null;
  if (innerSpace(t)) return NaN;   // F31 (F30-04): spasi/NBSP di tengah angka ('1 7', pemisah ribuan) bukan angka; jangan diam-diam jadi 17
  t = t.replace(/[\s\u00a0]/g, '').replace(/%$/, '');
  if (/^-?\d+,\d+$/.test(t)) t = t.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
var UNIT = /['\u2019\u2032]|\bmenit\b|\bmin(?:utes?)?\b/gi;
function minOf(s) {   // sel judul menit: "5", "5'", "5 menit", "10 min" -> angka; selain itu NaN; kosong -> null
  var t = String(s == null ? '' : s).replace(UNIT, '').trim(); return numOf(t);
}
function hasUnit(s) { UNIT.lastIndex = 0; var r = UNIT.test(String(s)); UNIT.lastIndex = 0; return r; }
var isEmpty = function (c) { return String(c == null ? '' : c).trim() === ''; };
var isNum = function (c) { var n = numOf(c); return n !== null && !isNaN(n); };
function labelNo(c) { var m = /^\s*(?:vessel|ves|v)?\s*\.?\s*(\d{1,2})\s*$/i.exec(String(c == null ? '' : c)); return m ? Number(m[1]) : null; }

// parse(text, curTP, NV, MAXTP) -> { ok, error, warnings[], minutes[], rows[{no,cells[]}], info{} }
// curTP: titik waktu tabel sekarang (termasuk 0 di depan), dipakai bila tempelan tanpa baris menit.
function parse(text, curTP, NV, MAXTP) {
  NV = NV || 12; MAXTP = MAXTP || 9;
  var warnings = [], fail = function (msg) { return { ok: false, error: msg, warnings: warnings, minutes: [], rows: [], info: {} }; };
  var raw = String(text == null ? '' : text).replace(/\r/g, '').split('\n').filter(function (l) { return l.trim() !== ''; });
  if (!raw.length) return fail('Tempel dulu data dari Excel.');
  var tab = raw.some(function (l) { return l.indexOf('\t') >= 0; });
  var lines = raw.map(function (l) { return (tab ? l.split('\t') : l.trim().split(/\s+/)).map(function (c) { return String(c).trim(); }); });
  lines.forEach(function (c) { while (c.length && isEmpty(c[c.length - 1])) c.pop(); });   // sel kosong di ujung kanan
  lines = lines.filter(function (c) { return c.length > 0; });
  if (!lines.length) return fail('Tempel dulu data dari Excel.');
  if (lines.length > 40) return fail('Tempelan terlalu panjang (' + lines.length + ' baris). Salin hanya blok vessel dan titik waktu.');

  // 1. baris judul: baris awal tanpa satu pun angka (mis. "Vessel<TAB>Minutes")
  var title = 0; while (title < lines.length && !lines[title].some(function (c) { return !isEmpty(c) && !isNaN(minOf(c)) && minOf(c) !== null; })) title++;
  if (title >= lines.length) return fail('Tidak ada angka pada tempelan. Salin blok sel yang berisi nilai % terlarut.');
  var body = lines.slice(title);

  // 2. baris menit (header): sel pertama kosong/teks lalu angka menaik, atau semua angka dengan tanda menit/baris judul sebelumnya
  var hdr = null, first = body[0];
  var restNums = first.slice(1).filter(function (c) { return !isEmpty(c); });
  var firstIsLabel = isEmpty(first[0]) || isNaN(minOf(first[0]));   // kosong atau teks
  var allNum = first.every(function (c) { return isEmpty(c) || (!isNaN(minOf(c)) && minOf(c) !== null); });
  var cand = false;
  if (body.length >= 2) {
    if (firstIsLabel && restNums.length >= 2 && restNums.every(function (c) { return !isNaN(minOf(c)); })) cand = true;               // [kosong|teks, 5, 10, ...]
    else if (allNum && first.filter(function (c) { return !isEmpty(c); }).length >= 2 && (title > 0 || first.some(hasUnit))) cand = true;   // semua angka, ada judul di atasnya atau tanda menit
  }
  if (cand) {
    hdr = first; body = body.slice(1);
    if (!body.length) return fail('Baris menit ditemukan tetapi tidak ada baris vessel di bawahnya.');
  }

  var minutes = null, labelCol = false, H = 0;
  if (hdr) {
    labelCol = firstIsLabel;   // kolom pertama = nomor vessel
    var cols = labelCol ? hdr.slice(1) : hdr;
    minutes = cols.map(function (c) { return isEmpty(c) ? null : minOf(c); });
    if (minutes.some(function (m) { return m !== null && (isNaN(m) || m < 0); })) return fail('Baris menit berisi sel yang bukan angka menit (>= 0).');
    if (minutes.some(function (m) { return m === null; })) return fail('Baris menit punya sel kosong di tengah; lengkapi menitnya atau hapus kolomnya.');
    var seen = {}; for (var i = 0; i < minutes.length; i++) { if (seen[minutes[i]]) return fail('Menit ' + minutes[i] + ' muncul dua kali pada baris menit.'); seen[minutes[i]] = 1; }
    H = minutes.length;
  }

  // 3. nomor vessel di kolom pertama?
  var lab = body.map(function (r) { return labelNo(r[0]); });
  var rowsWithLabel = lab.every(function (x) { return x !== null; });
  var seqOK = rowsWithLabel && lab.every(function (x, i) { return x >= 1 && (i === 0 || x > lab[i - 1]); });
  var textLabel = body.every(function (r) { return /^\s*(vessel|ves|v)\b/i.test(String(r[0] || '')); });
  var hasLabel;
  if (hdr) {
    if (labelCol) hasLabel = lab.every(function (x) { return x !== null && x >= 1; }) && (body.some(function (r) { return r.length > H; }) || textLabel || lab.every(function (x, i) { return x === i + 1; }));
    else hasLabel = seqOK && body.every(function (r) { return r.length === H + 1; }) ? true : (seqOK && lab[0] === 1 && body.every(function (r) { return r.length > H; }));
  } else {
    // tanpa baris menit: nomor vessel hanya bila bertanda "Vessel n" atau urut 1..n tanpa celah mulai dari 1 dan ada kolom lain
    hasLabel = seqOK && body.every(function (r) { return r.length > 1; }) && (textLabel || lab.every(function (x, i) { return x === i + 1; }));
  }
  var vesselNo = [];
  if (hasLabel) {
    var nos = body.map(function (r) { return labelNo(r[0]); });
    if (nos.some(function (x) { return x === null; })) return fail('Kolom nomor vessel tidak konsisten: tiap baris harus diawali nomor vessel (1 sampai ' + NV + ').');
    if (nos.some(function (x) { return x < 1 || x > NV; })) return fail('Nomor vessel harus antara 1 dan ' + NV + '.');
    if (new Set(nos).size !== nos.length) return fail('Nomor vessel ganda pada tempelan.');
    vesselNo = nos;
  } else vesselNo = body.map(function (_, i) { return i + 1; });
  if (body.length > NV) return fail('Maksimum ' + NV + ' vessel; ' + body.length + ' baris ditemukan.');
  var data = body.map(function (r) { return hasLabel ? r.slice(1) : r; });

  // 4. kolom -> menit
  if (!minutes) {
    var ncol = Math.max.apply(null, data.map(function (r) { return r.length; }));
    var tp = (curTP && curTP.length) ? curTP.slice() : [0, 5, 10, 15, 20, 30, 45, 60];
    if (ncol === tp.length) minutes = tp.slice();
    else if (ncol === tp.length - 1) minutes = tp.slice(1);
    else return fail('Tempelan tanpa baris menit punya ' + ncol + ' kolom nilai, sedangkan tabel punya ' + (tp.length - 1) + ' titik waktu (' + tp.slice(1).join(', ') + ' menit; kolom 0 menit boleh ikut). Salin juga baris menit di atas data, supaya kolom tidak ditebak.');
    H = minutes.length;
  }
  // 5. jumlah kolom tiap baris tidak boleh melebihi jumlah menit (kurang = sel kosong, wajar)
  for (var r = 0; r < data.length; r++) if (data[r].length > H) return fail('Jumlah kolom tidak sama: vessel ' + vesselNo[r] + ' punya ' + data[r].length + ' nilai, baris menit hanya ' + H + ' kolom (' + minutes.join(', ') + '). Tidak ada yang diisi; periksa tempelan.');
  var shortRows = []; data.forEach(function (rw, i) { if (rw.length < H) shortRows.push(vesselNo[i]); });
  if (shortRows.length) warnings.push('Vessel ' + shortRows.join(', ') + ': nilai lebih sedikit dari ' + H + ' titik; sisanya dibiarkan kosong.');

  // 6. kolom 0 menit tidak diisi (selalu 0); menit lain jadi titik waktu
  var zeroIdx = minutes.indexOf(0), pos = minutes.filter(function (m) { return m > 0; });
  if (!pos.length) return fail('Tidak ada titik waktu lebih dari 0 menit pada tempelan.');
  if (pos.length + 1 > MAXTP) return fail('Titik waktu melebihi ' + MAXTP + ' (termasuk 0): ' + (pos.length + 1) + ' ditemukan.');
  var zeroBad = 0;
  var outRows = data.map(function (rw, i) {
    var cells = {};
    minutes.forEach(function (m, j) {
      var c = rw[j] === undefined ? '' : String(rw[j]).trim();
      if (m === 0) { if (c !== '' && numOf(c) !== 0) zeroBad++; return; }
      cells[m] = c;
    });
    return { no: vesselNo[i], cells: cells };
  });
  if (zeroIdx >= 0 && zeroBad) warnings.push('Kolom 0 menit berisi nilai selain 0 pada ' + zeroBad + ' sel; kolom 0 tidak dipakai (selalu 0).');
  var sorted = pos.slice().sort(function (a, b) { return a - b; });
  var filled = 0, bad = 0, sp = 0;
  outRows.forEach(function (rw) { sorted.forEach(function (m) { var c = rw.cells[m]; if (c !== undefined && c !== '') { filled++; var n = numOf(c); if (isNaN(n)) { if (innerSpace(c)) sp++; else bad++; } } }); });
  if (sp) warnings.push(sp + ' sel punya spasi di tengah angka (mis. "1 7" atau pemisah ribuan); tetap ditaruh di tabel dan ditandai, tidak ikut hitungan sampai spasinya dihapus.');
  if (bad) warnings.push(bad + ' sel bukan angka; tetap ditaruh di tabel dan ditandai, tidak ikut hitungan.');
  return { ok: true, error: '', warnings: warnings, minutes: [0].concat(sorted), rows: outRows,
    info: { vessels: outRows.length, points: sorted.length, filled: filled, header: !!hdr, title: title > 0, vessel_labels: hasLabel, zero_column: zeroIdx >= 0, separator: tab ? 'tab' : 'spasi', explicit_minutes: !!hdr } };
}
g.UDTPaste = { parse: parse, numOf: numOf, innerSpace: innerSpace };
})(typeof window !== 'undefined' ? window : globalThis);
