const enc = new TextEncoder();
const dec = new TextDecoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uText = (s) => b64u(enc.encode(s));
function unb64uText(s) {
  const b = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  return dec.decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
}

export async function hmac(secret, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

export async function sha256Hex(s) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export function getCookie(req, name) {
  const m = (req.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? m[1] : null;
}

export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export const normEmail = (email) => String(email || '').trim().toLowerCase();
export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail(email));

// Supabase REST(PostgREST) 호출. 서비스 키는 서버에서만 사용합니다.
export function sb(env, path, init = {}) {
  const key = env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json', ...(init.headers || {}) };
  headers.Authorization = 'Bearer ' + key;
  return fetch(env.SUPABASE_URL + '/rest/v1/' + path, { ...init, headers });
}

// Supabase Auth 관리 API(초대 등) 호출. 서비스 키는 서버에서만 사용합니다.
export function sbAuth(env, path, init = {}) {
  const key = env.SUPABASE_SERVICE_KEY;
  const headers = { apikey: key, 'Content-Type': 'application/json', ...(init.headers || {}) };
  headers.Authorization = 'Bearer ' + key;
  return fetch(env.SUPABASE_URL + '/auth/v1/' + path, { ...init, headers });
}

export function isAdminEmail(env, email) {
  const list = (env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(normEmail(email));
}

// --- 세션 쿠키(sess): Google 로그인 확인 후 발급하는 서명된 쿠키(7일) ---
export const SESSION_MAX_AGE = 7 * 24 * 3600;

export async function makeSessionCookie(env, email) {
  const payload = b64uText(JSON.stringify({ email: normEmail(email), exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE }));
  const sig = await hmac(env.DEVICE_SECRET, 'sess:' + payload);
  const expires = new Date(Date.now() + SESSION_MAX_AGE * 1000).toUTCString();
  return `sess=${payload}.${sig}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}; Expires=${expires}`;
}

export async function parseSession(req, env) {
  const c = getCookie(req, 'sess');
  if (!c) return null;
  const dot = c.lastIndexOf('.');
  if (dot < 1) return null;
  const payload = c.slice(0, dot), sig = c.slice(dot + 1);
  if (!safeEqual(sig, await hmac(env.DEVICE_SECRET, 'sess:' + payload))) return null;
  let data;
  try { data = JSON.parse(unb64uText(payload)); } catch { return null; }
  if (!isValidEmail(data.email) || !data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
  return { email: normEmail(data.email), exp: data.exp };
}

// 초대/허용 여부: 관리자(ADMIN_EMAILS)이거나 allowed_users에서 invited/active인 경우만 허용
export async function allowedInfo(env, email) {
  email = normEmail(email);
  if (isAdminEmail(env, email)) return { allowed: true, isAdmin: true, row: null };
  const r = await sb(env, `allowed_users?email=eq.${encodeURIComponent(email)}&select=email,role,status`);
  if (!r.ok) return { allowed: false, isAdmin: false, row: null, dbError: true };
  const rows = await r.json();
  const row = rows[0] || null;
  return { allowed: !!row && (row.status === 'invited' || row.status === 'active'), isAdmin: false, row };
}

// 세션이 있고 지금도 허용된 사용자면 { email, isAdmin } 반환
export async function allowedSession(req, env) {
  const s = await parseSession(req, env);
  if (!s) return null;
  const info = await allowedInfo(env, s.email);
  return info.allowed ? { email: s.email, isAdmin: info.isAdmin } : null;
}

// 관리자 판정: 유효한 세션 + ADMIN_EMAILS (장비 등록은 요구하지 않음 — 부트스트랩용)
export async function adminFrom(req, env) {
  const s = await parseSession(req, env);
  return s && isAdminEmail(env, s.email) ? s.email : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 장비 쿠키(dev)가 활성 장비인지, 소유자가 지정돼 있으면 세션 이메일과 같은지 확인
export async function deviceInfo(req, env, email) {
  const c = getCookie(req, 'dev');
  if (!c) return { registered: false, reason: 'no_cookie' };
  const [id, sig] = c.split('.');
  if (!id || !sig || !UUID.test(id)) return { registered: false, reason: 'bad_format' };
  if (!safeEqual(sig, await hmac(env.DEVICE_SECRET, id))) return { registered: false, reason: 'bad_signature' };
  const r = await sb(env, `devices?id=eq.${id}&select=status,owner_email`);
  if (!r.ok) return { registered: false, reason: 'db_error' };
  const row = (await r.json())[0];
  if (!row) return { registered: false, reason: 'not_found' };
  if (row.status !== 'active') return { registered: false, reason: 'not_active' };
  if (row.owner_email && email && normEmail(row.owner_email) !== normEmail(email)) return { registered: false, reason: 'owner_mismatch', ownerMismatch: true };
  return { registered: true, reason: 'ok', id, ownerEmail: row.owner_email || null };
}

export async function upsertAllowedUser(env, fields) {
  return sb(env, 'allowed_users?on_conflict=email', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(fields),
  });
}
