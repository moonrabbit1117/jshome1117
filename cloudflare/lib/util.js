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
  const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  for (const [k, v] of Object.entries(headers)) {
    if (Array.isArray(v)) for (const item of v) h.append(k, item);
    else h.set(k, v);
  }
  return new Response(JSON.stringify(data), { status, headers: h });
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

// --- 세션 쿠키(sess): 서명된 쿠키(7일). via='device'는 버튼 로그인, via='google'은 관리자 Google 로그인 ---
export const SESSION_MAX_AGE = 7 * 24 * 3600;

export async function makeSessionCookie(env, email, via = 'google') {
  const payload = b64uText(JSON.stringify({ email: normEmail(email), via, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE }));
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
  return { email: normEmail(data.email), via: data.via === 'device' ? 'device' : 'google', exp: data.exp };
}

// 초대 정보: ADMIN_EMAILS이거나 allowed_users에 초대됨/활성으로 있는 경우만 접속 허용.
// role이 admin이면 관리자 페이지 권한도 있습니다.
export async function allowedInfo(env, email) {
  email = normEmail(email);
  if (isAdminEmail(env, email)) return { allowed: true, isAdmin: true, row: null };
  const r = await sb(env, `allowed_users?email=eq.${encodeURIComponent(email)}&select=email,role,status,invited_by,created_at,last_login_at`);
  if (!r.ok) return { allowed: false, isAdmin: false, row: null, dbError: true };
  const row = (await r.json())[0] || null;
  const allowed = !!row && (row.status === 'invited' || row.status === 'active');
  return { allowed, isAdmin: allowed && row.role === 'admin', row };
}

// 로그인 성공 시 초대 상태를 활성으로 바꾸고 마지막 로그인 시각을 기록합니다.
export async function markLogin(env, email) {
  email = normEmail(email);
  const fields = { status: 'active', last_login_at: new Date().toISOString() };
  const r = await sb(env, `allowed_users?email=eq.${encodeURIComponent(email)}`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(fields),
  });
  if (r.ok && (await r.json()).length) return;
  if (isAdminEmail(env, email)) {
    await sb(env, 'allowed_users', {
      method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ email, role: 'admin', ...fields }),
    }).catch(() => null);
  }
}

// 관리자 판정: Google 로그인(via='google') 세션 + 관리자 권한(ADMIN_EMAILS 또는 초대 목록의 관리자).
// 버튼 로그인(via='device') 세션은 관리자 이메일이어도 관리자 권한이 없습니다.
export async function adminFrom(req, env) {
  const s = await parseSession(req, env);
  if (!s || s.via !== 'google') return null;
  const info = await allowedInfo(env, s.email);
  return info.isAdmin ? s.email : null;
}

// 장비 쿠키(dev): 등록된 장비 기록 id를 서명한 쿠키(1년).
// 로그인 세션이 끊겨도 남아 있어 "로그인 하기" 버튼만으로 다시 로그인할 수 있습니다.
export const DEVICE_MAX_AGE = 365 * 24 * 3600;
export async function makeDeviceCookie(env, id) {
  const sig = await hmac(env.DEVICE_SECRET, id);
  const expires = new Date(Date.now() + DEVICE_MAX_AGE * 1000).toUTCString();
  return `dev=${id}.${sig}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${DEVICE_MAX_AGE}; Expires=${expires}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 장비 쿠키(dev)가 활성 장비인지, 소유자가 지정돼 있으면 세션 이메일과 같은지 확인
export async function deviceInfo(req, env, email) {
  const c = getCookie(req, 'dev');
  if (!c) return { registered: false, reason: 'no_cookie' };
  const [id, sig] = c.split('.');
  if (!id || !sig || !UUID.test(id)) return { registered: false, reason: 'bad_format' };
  if (!safeEqual(sig, await hmac(env.DEVICE_SECRET, id))) return { registered: false, reason: 'bad_signature' };
  const r = await sb(env, `devices?id=eq.${id}&select=status,owner_email,name`);
  if (!r.ok) return { registered: false, reason: 'db_error' };
  const row = (await r.json())[0];
  if (!row) return { registered: false, reason: 'not_found' };
  if (row.status !== 'active') return { registered: false, reason: 'not_active' };
  if (row.owner_email && email && normEmail(row.owner_email) !== normEmail(email)) return { registered: false, reason: 'owner_mismatch', ownerMismatch: true };
  return { registered: true, reason: 'ok', id, ownerEmail: row.owner_email || null, nickname: row.name || null };
}

