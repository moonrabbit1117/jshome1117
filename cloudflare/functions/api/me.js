import { json, parseSession, allowedInfo } from '../../lib/util.js';

// 게이트/어드민 화면이 현재 로그인 상태를 알 수 있게 합니다.
export async function onRequestGet({ request, env }) {
  const s = await parseSession(request, env);
  const info = s ? await allowedInfo(env, s.email) : { allowed: false, isAdmin: false };
  return json({
    ok: true,
    loggedIn: !!s && info.allowed,
    email: s?.email || null,
    isAdmin: !!s && s.via === 'google' && info.isAdmin,
  });
}
