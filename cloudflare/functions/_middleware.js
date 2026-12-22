import { getCookie, hmac, safeEqual, sb, json } from '../lib/util.js';

// 장비 인증 없이 열려 있는 경로: 인증 페이지, 장비 등록 API, 관리자 API(자체 인증)
const OPEN = ['/gate.html', '/api/enroll', '/favicon.ico'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cache = new Map(); // 장비 id -> { ok, at }  (해제 후 최대 DEVICE_CACHE_MS 동안 남을 수 있음)

function secure(res) {
  const r = new Response(res.body, res);
  r.headers.set('X-Content-Type-Options', 'nosniff');
  r.headers.set('X-Frame-Options', 'DENY');
  r.headers.set('Referrer-Policy', 'no-referrer');
  r.headers.set('Cache-Control', 'private, no-store');
  return r;
}

async function deviceOk(request, env) {
  const c = getCookie(request, 'dev');
  if (!c) return false;
  const [id, sig] = c.split('.');
  if (!id || !sig || !UUID.test(id)) return false;
  if (!safeEqual(sig, await hmac(env.DEVICE_SECRET, id))) return false; // 쿠키 위조 방지
  const ttl = Number(env.DEVICE_CACHE_MS ?? 30000);
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < ttl) return hit.ok;
  const r = await sb(env, `devices?id=eq.${id}&select=status`);
  let ok = false;
  if (r.ok) { const rows = await r.json(); ok = rows[0]?.status === 'active'; }
  cache.set(id, { ok, at: Date.now() });
  return ok;
}

export async function onRequest({ request, env, next }) {
  const { pathname } = new URL(request.url);
  if (OPEN.includes(pathname) || pathname.startsWith('/api/admin/')) return secure(await next());
  if (await deviceOk(request, env)) return secure(await next());
  if (pathname.startsWith('/api/')) return json({ error: 'device' }, 401);
  return Response.redirect(new URL('/gate.html', request.url).toString(), 302);
}
