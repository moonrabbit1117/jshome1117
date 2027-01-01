import { parseSession, allowedInfo, deviceInfo, json } from '../lib/util.js';

// 로그인 없이 열려 있는 경로: 게이트/어드민/콜백 페이지(자체 화면 처리),
// 세션 관련 API, 장비 등록 API(자체 세션 검사), 관리자 API(자체 관리자 세션 검사)
const OPEN = ['/colors.css', '/gate', '/admin', '/auth/callback', '/api/config', '/api/session', '/api/me', '/api/logout', '/api/enroll', '/privacy', '/favicon.ico'];
const cache = new Map(); // email -> { ok, at } (초대 해제 후 최대 DEVICE_CACHE_MS 동안 남을 수 있음)

function secure(res) {
  const r = new Response(res.body, res);
  // 응답을 새로 만들 때 Set-Cookie가 빠지는 런타임이 있어 명시적으로 옮깁니다.
  const cookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  if (cookies.length) {
    r.headers.delete('Set-Cookie');
    for (const c of cookies) r.headers.append('Set-Cookie', c);
  }
  r.headers.set('X-Content-Type-Options', 'nosniff');
  r.headers.set('X-Frame-Options', 'DENY');
  r.headers.set('Referrer-Policy', 'no-referrer');
  r.headers.set('Cache-Control', 'private, no-store');
  return r;
}

async function stillAllowed(env, email) {
  const ttl = Number(env.DEVICE_CACHE_MS ?? 30000);
  const hit = cache.get(email);
  if (hit && Date.now() - hit.at < ttl) return hit.ok;
  const info = await allowedInfo(env, email);
  cache.set(email, { ok: info.allowed, at: Date.now() });
  return info.allowed;
}

// 본문 페이지는 "초대된 Google 계정 세션"과 "등록된 장비"를 모두 요구합니다.
export async function onRequest({ request, env, next }) {
  let { pathname } = new URL(request.url);
  if (pathname.endsWith('.html')) pathname = pathname.slice(0, -5); // Pages는 확장자 없는 경로로 리디렉션
  if (OPEN.includes(pathname) || pathname.startsWith('/api/admin/')) return secure(await next());
  const session = await parseSession(request, env);
  const ok = !!session
    && await stillAllowed(env, session.email)
    && (await deviceInfo(request, env, session.email)).registered;
  if (ok) return secure(await next());
  if (pathname.startsWith('/api/')) return json({ error: 'auth' }, 401);
  return Response.redirect(new URL('/gate', request.url).toString(), 302);
}
