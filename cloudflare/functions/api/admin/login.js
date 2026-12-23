import { json } from '../../../lib/util.js';

// 예전 이메일/비밀번호 관리자 로그인은 제거됐습니다.
// 관리자는 /admin.html 에서 Google 계정으로 로그인합니다.
// (스냅샷 푸시로는 파일을 삭제할 수 없어 410으로 비활성화만 해 둡니다.)
export function onRequestPost() {
  return json({ error: 'gone', message: '비밀번호 로그인은 더 이상 사용하지 않습니다. Google 로그인을 이용해 주세요.' }, 410);
}
