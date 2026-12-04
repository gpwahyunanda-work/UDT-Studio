// F29: ekspor hanya BATCH TERPILIH (kotak centang di matriks). Parameter `batches` = kunci baris matriks (kode batch, atau "kode varian"), dipisah koma
// atau diulang (`batches=a&batches=b`). Daftar putih = kunci baris dashboard; di luar itu 400 (tanpa menyentuh data). Kosong/absen = semua batch (perilaku lama).
// Hasil: run batch terpilih + run pembanding yang dirujuk perbandingannya; perbandingan antar run yang dipertahankan.
import { HttpError } from './ingest.js';

export const MAX_BATCH_PARAM = 200;
export const rowKeyOf = (r) => (r.variant ? `${r.batch_no} ${r.variant}` : r.batch_no);

export function parseBatchTokens(values, keys) {
  const set = new Set(keys), out = [];
  for (const v of values || []) {
    const s = String(v ?? '');
    const parts = set.has(s) ? [s] : s.split(',');   // kunci yang memuat koma tetap utuh bila cocok persis
    for (const p of parts) { const t = p.trim(); if (t && !out.includes(t)) out.push(t); }
  }
  return out;
}

// data = hasil withOfficialF2; dash = buildDashboard. Mengembalikan null bila tanpa pilihan (semua batch).
export function selectBatches(data, dash, values) {
  const rows = dash.runs, keys = rows.map((r) => r.key);
  const tokens = parseBatchTokens(values, keys);
  if (!tokens.length) return null;
  if (tokens.length > MAX_BATCH_PARAM) throw new HttpError(400, 'Terlalu banyak batch pada parameter batches');
  const sel = new Set(), missing = [];
  for (const t of tokens) {
    if (keys.includes(t)) { sel.add(t); continue; }
    const byCode = rows.filter((r) => r.code === t);   // kode batch tanpa varian = semua variannya
    if (byCode.length) byCode.forEach((r) => sel.add(r.key)); else missing.push(t);
  }
  if (missing.length) throw new HttpError(400, 'Batch tidak ada pada produk ini', { details: missing.map((m) => `${String(m).slice(0, 80)}: tidak ditemukan`) });
  const chosen = new Set(data.runs.filter((r) => sel.has(rowKeyOf(r))).map((r) => r.run_id));
  const cmps = data.comparisons.filter((c) => chosen.has(c.test_run_id));
  const keep = new Set([...chosen, ...cmps.map((c) => c.ref_run_id)]);
  return { runs: data.runs.filter((r) => keep.has(r.run_id)), comparisons: cmps.filter((c) => keep.has(c.ref_run_id)), selected: [...sel] };
}
