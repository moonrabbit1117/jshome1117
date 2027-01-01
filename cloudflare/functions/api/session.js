import { json, normEmail, allowedInfo, markLogin, makeSessionCookie } from '../../lib/util.js';

// Google 로그인: Supabase access_token을 확인하고, 초대 목록에 초대됨/활성인
// 사용자(또는 관리자)일 때만 세션 쿠키(sess, via='google')를 발급합니다.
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
  if (!info.allowed) return json({ error: 'not_invited' }, 403);
  await markLogin(env, email);
  return json(
    { ok: true, email, isAdmin: info.isAdmin },
    200,
    { 'Set-Cookie': await makeSessionCookie(env, email, 'google') },
  );
}
