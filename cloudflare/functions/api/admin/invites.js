import { json } from '../../../lib/util.js';

// 예전 방식은 제거됐습니다. 최초 등록은 /api/register, 이후 로그인은 /api/quick-login 을 씁니다.
// (스냅샷 푸시로는 파일을 삭제할 수 없어 410으로 비활성화만 해 둡니다.)
export function onRequestPost() {
  return json({ error: 'gone' }, 410);
}
export function onRequestGet() {
  return json({ error: 'gone' }, 410);
}
export function onRequestDelete() {
  return json({ error: 'gone' }, 410);
}
