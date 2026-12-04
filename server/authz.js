// F10: SATU tabel kebenaran peran x endpoint. Dipakai server (guard) dan tes (matriks); docs/KONTRAK_API_COMPILER.md memuat tabel yang sama (tes membandingkan).
// F27: min: 'any' (peran apa pun yang sudah masuk), lalu pembaca < formdev < andev < admin. Rute tidak terdaftar: 404 setelah masuk.
// formdev = hanya Compiler (tambah/ubah/hapus); andev = formdev + Studio + approval; admin = semua. 'penulis' = peran LAMA (sebelum migrasi 0009): diperlakukan seperti formdev (hak paling kecil) sampai dipindah.
export const RANK = { pembaca: 1, formdev: 2, penulis: 2, andev: 3, admin: 4 };
export const ROLES = ['pembaca', 'formdev', 'andev', 'admin'];
export const STUDIO_ROLES = ['andev', 'admin'];
export const canStudio = (role) => STUDIO_ROLES.includes(role);
export const canArchitecture = (role) => role === 'admin';
export const RULES = [
  // [method, pola, min, contoh path untuk tes]
  ['GET', /^\/api\/me$/, 'any', '/api/me'],
  ['POST', /^\/api\/auth\/logout$/, 'any', '/api/auth/logout'],
  ['POST', /^\/api\/auth\/password$/, 'any', '/api/auth/password'],
  ['PUT', /^\/api\/me\/analyst$/, 'any', '/api/me/analyst'],
  ['GET', /^\/api\/products$/, 'pembaca', '/api/products'],
  ['GET', /^\/api\/products\/deleted$/, 'formdev', '/api/products/deleted'],
  ['GET', /^\/api\/products\/\d+$/, 'pembaca', '/api/products/1'],
  ['GET', /^\/api\/products\/\d+\/dashboard$/, 'pembaca', '/api/products/1/dashboard'],
  ['GET', /^\/api\/products\/\d+\/export$/, 'pembaca', '/api/products/1/export'],
  ['GET', /^\/api\/products\/\d+\/approvals$/, 'pembaca', '/api/products/1/approvals'],
  ['GET', /^\/api\/products\/\d+\/approvals\/history$/, 'andev', '/api/products/1/approvals/history'],
  ['POST', /^\/api\/products\/\d+\/approvals$/, 'andev', '/api/products/1/approvals'],
  ['GET', /^\/api\/compiles$/, 'pembaca', '/api/compiles'],
  ['GET', /^\/api\/compiles\/\d+$/, 'pembaca', '/api/compiles/1'],
  ['GET', /^\/api\/compiles\/\d+\/data$/, 'pembaca', '/api/compiles/1/data'],
  ['GET', /^\/api\/compiles\/\d+\/export$/, 'pembaca', '/api/compiles/1/export'],
  ['GET', /^\/api\/compiles\/match$/, 'formdev', '/api/compiles/match'],
  ['GET', /^\/api\/products\/match$/, 'formdev', '/api/products/match'],
  ['GET', /^\/api\/compiles\/\d+\/removed$/, 'formdev', '/api/compiles/1/removed'],
  ['GET', /^\/api\/runs\/\d+\/audit$/, 'formdev', '/api/runs/1/audit'],
  ['GET', /^\/api\/imports\/\d+\/report$/, 'formdev', '/api/imports/1/report'],
  ['POST', /^\/api\/products$/, 'formdev', '/api/products'],
  ['POST', /^\/api\/products\/\d+\/runs\/preview$/, 'formdev', '/api/products/1/runs/preview'],
  ['POST', /^\/api\/products\/\d+\/runs$/, 'formdev', '/api/products/1/runs'],
  ['POST', /^\/api\/products\/\d+\/delete$/, 'formdev', '/api/products/1/delete'],
  ['POST', /^\/api\/products\/\d+\/restore$/, 'formdev', '/api/products/1/restore'],
  ['POST', /^\/api\/compiles$/, 'andev', '/api/compiles'],
  ['POST', /^\/api\/compiles\/\d+\/aliases$/, 'formdev', '/api/compiles/1/aliases'],
  ['PATCH', /^\/api\/runs\/\d+$/, 'formdev', '/api/runs/1'],
  ['POST', /^\/api\/runs\/\d+\/delete$/, 'formdev', '/api/runs/1/delete'],
  ['POST', /^\/api\/runs\/\d+\/restore$/, 'formdev', '/api/runs/1/restore'],
  ['POST', /^\/api\/imports\/xlsx$/, 'formdev', '/api/imports/xlsx'],
  ['POST', /^\/api\/imports$/, 'formdev', '/api/imports'],
  ['POST', /^\/api\/ingest\/preview$/, 'andev', '/api/ingest/preview'],
  ['POST', /^\/api\/ingest\/commit$/, 'andev', '/api/ingest/commit'],
  ['GET', /^\/api\/record\/tables$/, 'pembaca', '/api/record/tables'],
  ['GET', /^\/api\/record\/tables\/[a-z_]+$/, 'pembaca', '/api/record/tables/compile'],
  ['GET', /^\/api\/record\/tables\/[a-z_]+\/csv$/, 'pembaca', '/api/record/tables/compile/csv'],
  ['POST', /^\/api\/record\/tables\/[a-z_]+\/rows$/, 'admin', '/api/record/tables/compile/rows'],
  ['PATCH', /^\/api\/record\/tables\/[a-z_]+\/rows\/\d+$/, 'admin', '/api/record/tables/compile/rows/1'],
  ['POST', /^\/api\/record\/tables\/[a-z_]+\/rows\/\d+\/delete$/, 'admin', '/api/record/tables/run/rows/1/delete'],
  ['POST', /^\/api\/record\/tables\/[a-z_]+\/rows\/\d+\/restore$/, 'admin', '/api/record/tables/run/rows/1/restore'],
  ['GET', /^\/api\/admin\/users$/, 'admin', '/api/admin/users'],
  ['POST', /^\/api\/admin\/users$/, 'admin', '/api/admin/users'],
  ['PATCH', /^\/api\/admin\/users\/\d+$/, 'admin', '/api/admin/users/1'],
];
// Tanpa sesi: hanya login dan health (dikelola langsung di handler).
export const PUBLIC_ROUTES = [['GET', '/api/health'], ['POST', '/api/auth/login']];

export function requiredRole(method, path) {
  const hit = RULES.find(([m, re]) => m === method && re.test(path));
  return hit ? hit[2] : null;
}
export const allowed = (role, min) => min === 'any' || RANK[role] >= RANK[min];
