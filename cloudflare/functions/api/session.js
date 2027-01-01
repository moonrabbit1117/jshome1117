import { json, normEmail, allowedInfo, markLogin, deviceInfo, makeSessionCookie } from '../../lib/util.js';

// 관리자 Google 로그인 전용: Google 로그인 후 받은 Supabase access_token을 확인하고,
// 관리자(ADMIN_EMAILS 또는 초대 목록의 관리자)일 때만 세션 쿠키(sess, via='google')를 발급합니다.
// 일반 사용자는 /api/register 와 /api/quick-login 을 씁니다.
export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const token = String(body.access_token || body.accessToken || '');
  if (!token) return json({ error: 'bad' }, 400);

  const r = await fetch(env.SUPABASE_URL + '/auth/v1/user', {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token },
  });
  if (!r.ok) return json({ error: 'invalid_token' }, 401);
  const u = await r.json();
  const email = normEmail(u.email);
  const verified = !!(u.email_confirmed_at || u.confirmed_at || u.user_metadata?.email_verified === true);
  if (!email || !verified) return json({ error: 'email_not_verified' }, 403);
  const info = await allowedInfo(env, email);
  if (!info.isAdmin) return json({ error: 'not_admin' }, 403);

  await markLogin(env, email);
  const device = await deviceInfo(request, env, email);
  return json(
    { ok: true, email, isAdmin: true, deviceRegistered: device.registered },
    200,
    { 'Set-Cookie': await makeSessionCookie(env, email, 'google') },
  );
}
