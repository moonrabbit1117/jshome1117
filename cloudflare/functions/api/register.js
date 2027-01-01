import { json, sb, normEmail, isValidEmail, deviceInfo, allowedInfo, markLogin, makeSessionCookie, makeDeviceCookie } from '../../lib/util.js';

// 최초 1회 등록: 초대 목록에 있는 이메일만, 별명 + 이메일로 바로 활성화하고 로그인시킵니다.
// 이 브라우저가 이미 같은 이메일로 등록돼 있으면 그 기록을 재사용하고,
// 아니면 새 장비 기록을 만듭니다. 한 이메일로 장비를 여러 개 등록할 수 있습니다.
export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const nickname = String(b.nickname || '').trim();
  if (!nickname || nickname.length > 30) return json({ error: 'nickname' }, 400);
  const email = normEmail(b.email || '');
  if (!isValidEmail(email)) return json({ error: 'email' }, 400);
  const info = await allowedInfo(env, email);
  if (!info.allowed) return json({ error: 'not_invited' }, 403);

  const now = new Date().toISOString();
  const userAgent = (request.headers.get('User-Agent') || '').slice(0, 200);
  const existing = await deviceInfo(request, env, null);
  let id;
  if (existing.registered && normEmail(existing.ownerEmail) === email) {
    id = existing.id;
    const up = await sb(env, `devices?id=eq.${id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ name: nickname, user_agent: userAgent, enrolled_at: now }),
    });
    if (!up.ok) return json({ error: 'db' }, 502);
  } else {
    const ins = await sb(env, 'devices', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ name: nickname, owner_email: email, status: 'active', enrolled_at: now, user_agent: userAgent }),
    });
    if (!ins.ok) return json({ error: 'db' }, 502);
    const created = await ins.json();
    id = created[0]?.id;
    if (!id) return json({ error: 'db' }, 502);
  }

  await markLogin(env, email);
  return json({ ok: true, nickname, email }, 200, {
    'Set-Cookie': [await makeDeviceCookie(env, id), await makeSessionCookie(env, email, 'device')],
  });
}
