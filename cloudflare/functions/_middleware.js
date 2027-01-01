import { parseSession, allowedInfo, json } from '../lib/util.js';

// 로그인 없이 열려 있는 경로: 게이트/어드민/콜백 페이지(자체 화면 처리),
// 세션 관련 API(자체 검사), 관리자 API(자체 관리자 세션 검사)
const OPEN = ['/colors.css', '/gate', '/admin', '/auth/callback', '/api/config', '/api/session', '/api/me', '/api/logout', '/privacy', '/favicon.ico'];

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

// 본문 페이지는 Google 로그인 세션과 초대 목록에서 활성 상태일 것을 요구합니다.
// 관리자가 비활성화·초대 삭제를 하면 로그인해 있던 사용자도
// 다음 요청부터 바로 차단됩니다(캐시 없음).
export async function onRequest({ request, env, next }) {
  let { pathname } = new URL(request.url);
  if (pathname.endsWith('.html')) pathname = pathname.slice(0, -5); // Pages는 확장자 없는 경로로 리디렉션
  if (OPEN.includes(pathname) || pathname.startsWith('/api/admin/')) return secure(await next());
  const session = await parseSession(request, env);
  let ok = false;
  if (session) {
    ok = (await allowedInfo(env, session.email)).allowed;
  }
  if (ok) return secure(await next());
  if (pathname.startsWith('/api/')) return json({ error: 'auth' }, 401);
  return Response.redirect(new URL('/gate', request.url).toString(), 302);
}
