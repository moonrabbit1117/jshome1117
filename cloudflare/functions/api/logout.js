import { json } from '../../lib/util.js';

// 세션 쿠키만 지웁니다. 장비 등록 쿠키(dev)는 그대로 둡니다.
export function onRequestPost() {
  return json({ ok: true }, 200, { 'Set-Cookie': 'sess=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0' });
}
