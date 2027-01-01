import { json } from '../../lib/util.js';

// 세션 쿠키를 지웁니다. 로그아웃하면 제목과 Google 로그인 버튼만 있는 화면으로 돌아갑니다.
export function onRequestPost() {
  return json({ ok: true }, 200, { 'Set-Cookie': 'sess=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0' });
}
