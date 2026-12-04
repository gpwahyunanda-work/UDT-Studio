// F26 (D): deteksi jenis berkas unggahan Compiler dan impor LANGSUNG dari berkas hasil UDT Studio (Master Calculation).
// Peta sel: data/request_yonathan_27nov/handover-udtpharos/REFERENSI_PEMETAAN_SEL_UDT_STUDIO.md bagian 1 (Calculation).
//   E3 produk, E4 batch, E6 deskripsi medium, E7 aparatus, E9 Reference/Test Product, E10 analis, E11 tanggal uji, M15 volume media,
//   D21:L21 label menit, D55:L66 % terlarut terkoreksi per vessel (12 x 9; NILAI TERHITUNG yang tersimpan di berkas, bukan rumus baru).
// Tidak ada rumus f2/statistik di sini; f2 dihitung server lewat verifyStudioComparisons (Langkah 4) seperti kiriman Studio.
import * as step4 from '../step4.js';
import { runProfile, f2Between } from '../lib/udtBridge.js';
import { HttpError } from '../ingest.js';
import { MEDIUM_CODES, mediumCodeFromTab } from './sheetReader.js';

const colNum = (L) => [...L].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
export const at = (t, ref) => { const m = /^([A-Z]+)(\d+)$/.exec(ref); const row = t.values[Number(m[2]) - 1]; return String((row || [])[colNum(m[1]) - 1] ?? '').trim(); };
const strip = (s) => String(s || '').replace(/^\s*:\s*/, '').replace(/\s+/g, ' ').trim();
const colL = (k) => String.fromCharCode(68 + k);   // D..L (maks 9 titik)

const isCalcTab = (t) => /(reference|test)\s+product/i.test(at(t, 'E9')) && /^\d+(?:[.,]\d+)?\s*['\u2019\u2032]?$/.test(at(t, 'D21'));
const isReportTab = (t) => /^report\b/i.test(t.name) || [8, 9, 10, 11, 12, 13, 14, 15, 16].some((r) => /method\s*reference/i.test(['B', 'C', 'D'].map((c) => at(t, c + r)).join(' ')));
const isSummaryTab = (t) => { for (let r = 10; r <= 60; r++) if (/^f2$/i.test(at(t, 'M' + r))) return true; return false; };

export const UPLOAD_HELP = 'Berkas yang diterima: (1) sheet lama bernama "Development of <produk> <kekuatan> <bentuk>.xlsx" (tab Release, pH 1,2, pH 4,5, pH 6,8, Air), atau (2) berkas hasil UDT Studio yang memuat tab Calculation, contoh nama "UDT Vastrol F0048J26A pH 6,8 - Calculation.xlsx" (diimpor ke produk yang dipilih).';

export function classifyUpload(tabs, fileName) {
  const calc = tabs.filter(isCalcTab);
  if (calc.length) return { kind: 'udt_calculation', calc };
  if (tabs.some((t) => mediumCodeFromTab(t.name)) || /^development of\b/i.test(fileName)) return { kind: 'sheet_lama' };
  if (tabs.some(isReportTab)) return { kind: 'udt_report' };
  if (tabs.some(isSummaryTab)) return { kind: 'udt_summary' };
  return { kind: 'tidak_dikenal' };
}

export function unsupportedMessage(kind, fileName) {
  if (kind === 'udt_report') return [`Berkas "${fileName}" tampak seperti laporan UDT (tab Report), bukan sheet "Development of ...".`, 'Tab Report hanya memuat ringkasan tujuh titik waktu dan tidak menyimpan data penuh. Unggah berkas Calculation dari UDT Studio (nama berkas berakhiran "- Calculation.xlsx", atau berkas Studio yang memuat tab Calculation); data per vessel akan terbaca otomatis.', UPLOAD_HELP];
  if (kind === 'udt_summary') return [`Berkas "${fileName}" tampak seperti Summary UDT (ringkasan per medium), bukan sheet "Development of ...".`, 'Summary tidak dapat diimpor karena hanya berisi ringkasan. Unggah berkas Calculation dari UDT Studio.', UPLOAD_HELP];
  return [`Berkas "${fileName}" tidak dikenali sebagai sheet lama maupun laporan UDT Studio (tidak ada tab Release/pH/Air dan tidak ada tab Calculation).`, UPLOAD_HELP];
}

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
export function parseDateLoose(s) {
  const t = strip(s); if (!t) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); let y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = /^(\d{1,2})[\s\-/.]+([A-Za-z]{3,})[a-z]*\.?[\s\-/.,]+(\d{4})$/.exec(t)) && MON[m[2].slice(0, 3).toLowerCase()]) { d = +m[1]; mo = MON[m[2].slice(0, 3).toLowerCase()]; y = +m[3]; }
  else if ((m = /^([A-Za-z]{3,})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(t)) && MON[m[1].slice(0, 3).toLowerCase()]) { mo = MON[m[1].slice(0, 3).toLowerCase()]; d = +m[2]; y = +m[3]; }
  else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else return null;
  const iso = `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const dt = new Date(iso + 'T00:00:00Z'); return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso ? iso : null;
}

export function mediumCodeFromDesc(desc, tabName) {
  const d = String(desc || '');
  let m = /pH\s*(\d+)\s*[.,]\s*(\d+)/i.exec(d); if (m && MEDIUM_CODES.includes(`${m[1]},${m[2]}`)) return `${m[1]},${m[2]}`;
  if (/release|hcl\s*0\s*[.,]\s*1/i.test(d)) return 'Release';
  if (/\b(air|water|aquadest|aqua)\b/i.test(d)) return 'Air';
  return mediumCodeFromTab(tabName || '');
}

// Hasil: { pkg (tanpa compile_id), info }. existing = Map kode medium -> nama medium tersimpan (dipakai agar tidak bentrok nama).
export function parseCalculation(calcTabs, { fileName, existing = new Map() }) {
  const errs = [], runs = [], mediums = new Map(), notes = [], used = new Set();
  const rep = [];
  for (const t of calcTabs) {
    const P = `Tab "${t.name}"`;
    const brand = strip(at(t, 'E3')) || null, batch = strip(at(t, 'E4')), purpose = strip(at(t, 'E9')), desc = strip(at(t, 'E6'));
    if (!batch) { errs.push(`${P}: nomor batch (E4) kosong.`); continue; }
    const code = mediumCodeFromDesc(desc, t.name);
    if (!code) { errs.push(`${P}: medium tidak dikenali dari deskripsi "${desc || '(kosong)'}" (E6). Harus memuat Release, pH 1,2 / 4,5 / 6,8, atau Air.`); continue; }
    const role = /reference/i.test(purpose) ? 'reference' : 'uji';
    const minutes = []; let k = 0;
    for (; k < 9; k++) { const lab = at(t, colL(k) + '21'); if (!lab) break; const n = Number(lab.replace(/['\u2019\u2032]/g, '').replace(',', '.')); if (!Number.isFinite(n) || n <= 0) { errs.push(`${P}: label menit "${lab}" (${colL(k)}21) bukan angka lebih dari 0.`); break; } minutes.push(n); }
    if (!minutes.length) { errs.push(`${P}: tidak ada label menit pada D21:L21.`); continue; }
    if (new Set(minutes).size !== minutes.length) { errs.push(`${P}: label menit ganda.`); continue; }
    const values = []; let blank = 0, anyArea = false;
    for (let i = 1; i <= 12; i++) {
      const row = minutes.map((_, j) => { const s = at(t, colL(j) + (54 + i)); if (s === '') return null; const n = Number(s.replace(',', '.')); if (!Number.isFinite(n)) { blank++; return null; } return n; });
      if (row.some((x) => x !== null)) values.push({ no: i, values: row });
      if (minutes.some((_, j) => at(t, colL(j) + (21 + i)) !== '')) anyArea = true;
    }
    if (!values.length) { errs.push(anyArea ? `${P}: nilai % terlarut (D55:L66) belum terhitung di berkas (hanya rumus tanpa hasil tersimpan). Buka berkas di Excel atau Google Sheets, biarkan terhitung, simpan sebagai .xlsx, lalu unggah lagi.` : `${P}: tidak ada nilai % terlarut pada D55:L66.`); continue; }
    if (blank) notes.push(`${P}: ${blank} sel D55:L66 berisi galat rumus atau teks dan dilewati.`);
    const key = `${t.name}`;
    const id = `${code}|${batch}`; if (used.has(id)) { errs.push(`${P}: batch "${batch}" pada medium ${code} muncul di lebih dari satu tab.`); continue; } used.add(id);
    const date = parseDateLoose(at(t, 'E11')) || parseDateLoose(at(t, 'N11')) || parseDateLoose(at(t, 'N8'));
    if (!date) notes.push(`${P}: tanggal uji (E11) tidak terbaca ("${at(t, 'E11')}"); run disimpan tanpa tanggal.`);
    const vol = at(t, 'M15'), analyst = strip(at(t, 'E10'));
    if (!mediums.has(code)) mediums.set(code, { code, full_name: existing.get(code) || desc || code, volume_text: /^\d+([.,]\d+)?$/.test(vol) ? `${vol} ml` : (vol || null), apparatus: strip(at(t, 'E7')) || null, rpm_text: null, method: null, method_ref: null });
    runs.push({ key, medium_code: code, brand_name: brand || (role === 'reference' ? 'Produk Pembanding' : 'Produk Uji'), batch_no: batch, role, variant: '', test_date: date, manufacturer_site: null,
      note: `Diimpor dari laporan UDT Studio "${fileName}", tab "${t.name}".${analyst ? ` Analis pada laporan: ${analyst}.` : ''}`.slice(0, 4000), is_valid: true, invalid_reason: null, timepoints: minutes, values });
    rep.push({ tab: t.name, role, batch, medium: code, vessels: values.length, points: minutes.length, product: brand });
  }
  if (errs.length) throw new HttpError(400, `Berkas "${fileName}" tidak dapat diimpor`, { details: errs.slice(0, 12) });
  if (!runs.length) throw new HttpError(400, `Berkas "${fileName}" tidak berisi tab Calculation yang dapat dibaca`, { details: [UPLOAD_HELP] });
  const refs = runs.filter((r) => r.role === 'reference'), tests = runs.filter((r) => r.role === 'uji');
  if (!refs.length) notes.push('Tidak ada tab Reference Product pada berkas ini: run uji disimpan tanpa f2 (pembanding diambil dari data yang sudah ada di produk bila ada).');
  const prof = (r) => runProfile(step4, r.timepoints, Object.fromEntries(r.values.map((v) => [v.no, v.values])));
  const comparisons = [];
  for (const t of tests) for (const r of refs) {
    if (r.medium_code !== t.medium_code) continue;
    const l4 = f2Between(step4, prof(r), prof(t)); if (l4.error || !Number.isFinite(l4.f2)) { notes.push(`f2 ${t.batch_no} terhadap ${r.batch_no} (${t.medium_code}) belum dapat dihitung: ${l4.error || 'titik terisi kurang'}.`); continue; }
    comparisons.push({ testKey: t.key, refKey: r.key, f2: l4.f2, n_points: l4.n, total_sq: 0, conclusion_code: l4.outcome.code, conclusion_printed: l4.outcome.statusText, conclusion_is_printed: false, points: [] });   // nilai final dihitung ulang server (verifyStudioComparisons)
  }
  const products = [...new Set(rep.map((x) => x.product).filter(Boolean))];
  return { pkg: { mediums: [...mediums.values()], runs, comparisons }, info: { tabs: rep, products, notes, medium_codes: [...mediums.keys()] } };
}
