import { json, deviceInfo, isValidEmail, allowedInfo, markLogin, makeSessionCookie } from '../../lib/util.js';

// "로그인 하기" 버튼: 이 브라우저에 남아 있는 장비 쿠키가
// 지금도 등록된 장비 기록을 가리키면, 별도 입력 없이 세션을 발급합니다.
// 관리자가 그 장비 등록을 삭제했으면 여기서도 거부됩니다.
export async function onRequestPost({ request, env }) {
  const device = await deviceInfo(request, env, null);
  if (!device.registered || !isValidEmail(device.ownerEmail || '')) {
    return json({ error: 'need_register', reason: device.reason || null }, 401);
  }
  const info = await allowedInfo(env, device.ownerEmail);
  if (!info.allowed) return json({ error: 'not_invited' }, 403);
  await markLogin(env, device.ownerEmail);
  return json({ ok: true, nickname: device.nickname, email: device.ownerEmail }, 200, {
    'Set-Cookie': await makeSessionCookie(env, device.ownerEmail, 'device'),
  });
}
