import { parseSession, deviceInfo, allowedInfo, json, normEmail } from '../lib/util.js';

// 로그인 없이 열려 있는 경로: 게이트/어드민/콜백 페이지(자체 화면 처리),
// 최초 등록·버튼 로그인·세션 관련 API(자체 검사), 관리자 API(자체 관리자 세션 검사)
const OPEN = ['/colors.css', '/gate', '/admin', '/auth/callback', '/api/config', '/api/session', '/api/me', '/api/logout', '/api/register', '/api/quick-login', '/privacy', '/favicon.ico'];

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

// 본문 페이지는 로그인 세션, 초대 목록에서 활성 상태일 것, 그 사용자에게
// 등록된 장비 기록이 지금도 남아 있을 것을 모두 요구합니다.
// 관리자가 비활성화·초대 삭제·장비 등록 삭제를 하면 로그인해 있던
// 사용자도 다음 요청부터 바로 차단됩니다(캐시 없음).
export async function onRequest({ request, env, next }) {
  let { pathname } = new URL(request.url);
  if (pathname.endsWith('.html')) pathname = pathname.slice(0, -5); // Pages는 확장자 없는 경로로 리디렉션
  if (OPEN.includes(pathname) || pathname.startsWith('/api/admin/')) return secure(await next());
  const session = await parseSession(request, env);
  let ok = false;
  if (session) {
    const [device, info] = await Promise.all([
      deviceInfo(request, env, session.email),
      allowedInfo(env, session.email),
    ]);
    ok = info.allowed && device.registered && !!device.ownerEmail && normEmail(device.ownerEmail) === session.email;
  }
  if (ok) return secure(await next());
  if (pathname.startsWith('/api/')) return json({ error: 'auth' }, 401);
  return Response.redirect(new URL('/gate', request.url).toString(), 302);
}
