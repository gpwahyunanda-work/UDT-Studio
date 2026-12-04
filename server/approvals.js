// F27: status approval per batch (batch + varian) per produk. Tiga kondisi: belum -> terverifikasi (AD Lead Scientist) -> disetujui (AD Manager).
// Kewenangan pejabat TIDAK dapat dibuktikan dari akun (akun Andev bersama): yang tercatat = nama pejabat yang DIKETIK + jabatan + akun penindak + waktu server.
// Reset otomatis saat data run berubah dilakukan di basis data (pemicu 0010), bukan di sini, supaya semua jalur tulis tercakup.
import { HttpError, cleanText, BAD_TEXT_MSG } from './ingest.js';

export const STATUS = ['belum', 'terverifikasi', 'disetujui'];
const TITLE = { verifikasi: 'AD Lead Scientist', setujui: 'AD Manager' };
const NEXT = { verifikasi: ['belum', 'terverifikasi'], setujui: ['terverifikasi', 'disetujui'] };
const MAX_NOTE = 1000;

const shapeHist = (x) => ({ history_id: Number(x.history_id), action: x.action, from_status: x.from_status, to_status: x.to_status, officer_name: x.officer_name, officer_title: x.officer_title, note: x.note, account: x.account, at: x.at });

// Daftar status per batch+varian yang SUDAH punya catatan (selebihnya = belum). Pembaca/formdev: hanya lencana dan catatan terakhir.
export async function listApprovals(q, compileId) {
  const r = await q(`SELECT a.batch_no, a.variant, a.status, to_char(a.status_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') AS status_at,
      h.action AS last_action, h.officer_name, h.officer_title, h.note AS last_note
    FROM batch_approval a
    LEFT JOIN LATERAL (SELECT * FROM batch_approval_history x WHERE x.approval_id=a.approval_id ORDER BY x.history_id DESC LIMIT 1) h ON true
    WHERE a.compile_id=$1 ORDER BY a.batch_no, a.variant`, [compileId]);
  return { approvals: r.rows };
}

function checkKey(batch, variant) {
  if (typeof batch !== 'string' || !batch.trim() || batch.length > 200) throw new HttpError(400, 'Masukan tidak valid', { details: ['batch: wajib'] });
  if (variant !== undefined && variant !== null && typeof variant !== 'string') throw new HttpError(400, 'Masukan tidak valid', { details: ['variant: harus teks'] });
  return { batch, variant: variant || '' };
}
async function target(q, compileId, batch, variant) {
  const { variant: v } = checkKey(batch, variant);
  const ok = await q('SELECT 1 FROM run_visible r JOIN batch b ON b.batch_id=r.batch_id WHERE r.compile_id=$1 AND b.batch_no=$2 AND r.variant=$3 LIMIT 1', [compileId, batch, v]);
  if (!ok.rowCount) throw new HttpError(404, 'Batch (dan varian) ini tidak ditemukan pada produk');
  return { batch, variant: v };
}

export async function approvalHistory(q, compileId, batch, variant) {
  const t = checkKey(batch, variant);   // riwayat tetap terbaca walau semua run batch sedang dihapus
  const r = await q(`SELECT h.history_id, h.action, h.from_status, h.to_status, h.officer_name, h.officer_title, h.note, u.display_name AS account,
      to_char(h.at_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') AS at
    FROM batch_approval a JOIN batch_approval_history h ON h.approval_id=a.approval_id LEFT JOIN app_user u ON u.user_id=h.actor_user_id
    WHERE a.compile_id=$1 AND a.batch_no=$2 AND a.variant=$3 ORDER BY h.history_id DESC`, [compileId, t.batch, t.variant]);
  const cur = await q('SELECT status FROM batch_approval WHERE compile_id=$1 AND batch_no=$2 AND variant=$3', [compileId, t.batch, t.variant]);
  return { batch: t.batch, variant: t.variant, status: cur.rows[0]?.status || 'belum', history: r.rows.map(shapeHist) };
}

export async function applyApproval(db, { compileId, body, role, userId }) {
  const action = body.action;
  if (!['verifikasi', 'setujui', 'batal'].includes(action)) throw new HttpError(400, 'Masukan tidak valid', { details: ['action: verifikasi, setujui, atau batal'] });
  if (role !== 'andev' && !(role === 'admin' && action === 'batal')) throw new HttpError(403, role === 'admin' ? 'Admin hanya boleh membatalkan status' : 'Hanya Andev yang boleh mengelola status approval');
  const err = [];
  const name = typeof body.officer_name === 'string' ? cleanText(body.officer_name) : '';
  if (name === null) err.push('officer_name: ' + BAD_TEXT_MSG); else if (!name || name.length < 2 || name.length > 80) err.push('officer_name: nama pejabat wajib diketik (2 sampai 80 karakter)');
  let note = body.note === undefined || body.note === null ? '' : (typeof body.note === 'string' ? cleanText(body.note, { multiline: true }) : null);
  if (note === null) err.push('note: ' + BAD_TEXT_MSG); else if (note.length > MAX_NOTE) err.push('note: terlalu panjang'); else if (action === 'batal' && !note) err.push('note: catatan wajib saat membatalkan');
  if (err.length) throw new HttpError(400, 'Masukan tidak valid', { details: err });
  const t = await target((s, p) => db.query(s, p), compileId, body.batch, body.variant);
  await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`approval:${compileId}:${t.batch}:${t.variant}`]);
  let a = (await db.query('SELECT approval_id, status FROM batch_approval WHERE compile_id=$1 AND batch_no=$2 AND variant=$3 FOR UPDATE', [compileId, t.batch, t.variant])).rows[0];
  const cur = a ? a.status : 'belum';
  let to;
  if (action === 'batal') { if (cur === 'belum') throw new HttpError(409, 'Status masih Belum diverifikasi; tidak ada yang dibatalkan'); to = 'belum'; }
  else { const [need, next] = NEXT[action]; if (cur !== need) throw new HttpError(409, action === 'setujui' ? 'Setujui hanya bila batch sudah Terverifikasi' : 'Batch ini sudah ' + (cur === 'disetujui' ? 'Disetujui' : 'Terverifikasi')); to = next; }
  if (!a) a = (await db.query('INSERT INTO batch_approval(compile_id,batch_no,variant) VALUES ($1,$2,$3) RETURNING approval_id', [compileId, t.batch, t.variant])).rows[0];
  await db.query('UPDATE batch_approval SET status=$2, status_at=now() WHERE approval_id=$1', [a.approval_id, to]);
  await db.query('INSERT INTO batch_approval_history(approval_id,action,from_status,to_status,officer_name,officer_title,note,actor_user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [a.approval_id, action, cur, to, name, TITLE[action] || null, note || null, userId]);
  return { batch: t.batch, variant: t.variant, status: to };
}
