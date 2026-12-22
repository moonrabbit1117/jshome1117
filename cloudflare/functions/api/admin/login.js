import { json, isAdminEmail } from '../../../lib/util.js';

// 관리자 로그인: Supabase Auth(이메일/비밀번호)로 확인하고, 허용된 관리자 이메일만 통과
export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const email = String(b.email || '').trim();
  const r = await fetch(env.SUPABASE_URL + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: env.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: String(b.password || '') }),
  });
  if (!r.ok) return json({ error: 'login' }, 401);
  if (!isAdminEmail(env, email)) return json({ error: 'not-admin' }, 403);
  const s = await r.json();
  return json({ ok: true }, 200, { 'Set-Cookie': `adm=${s.access_token}; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=${s.expires_in || 3600}` });
}
