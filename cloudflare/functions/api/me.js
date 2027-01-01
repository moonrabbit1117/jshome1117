import { json, parseSession, deviceInfo, isAdminEmail, normEmail } from '../../lib/util.js';

// 게이트/어드민 화면이 현재 상태를 알 수 있게 합니다.
// deviceRegistered면 게이트에 "로그인 하기" 버튼을, 아니면 최초 등록 폼을 보여줍니다.
export async function onRequestGet({ request, env }) {
  const s = await parseSession(request, env);
  const device = await deviceInfo(request, env, null);
  const isAdmin = !!s && s.via === 'google' && isAdminEmail(env, s.email);
  return json({
    ok: true,
    loggedIn: !!s && device.registered && normEmail(device.ownerEmail) === s.email,
    email: s?.email || device.ownerEmail || null,
    nickname: device.nickname || null,
    mac: device.mac || null,
    isAdmin,
    deviceRegistered: device.registered,
    deviceReason: device.reason || null,
  });
}
