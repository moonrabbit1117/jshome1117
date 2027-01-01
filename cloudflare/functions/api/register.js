import { json, sb, normEmail, isValidEmail, normMac, makeSessionCookie, makeDeviceCookie } from '../../lib/util.js';

// 최초 1회 등록: 별명 + 이메일 + MAC 주소를 수집해 바로 활성화하고 로그인시킵니다.
// 같은 MAC이 같은 이메일로 이미 등록돼 있으면 그 기록을 재사용합니다(쿠키를 지운 경우 등).
// 같은 MAC이 다른 이메일로 등록돼 있으면 거부합니다.
// 한 이메일로 MAC을 여러 개 등록할 수 있습니다.
export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const nickname = String(b.nickname || '').trim();
  if (!nickname || nickname.length > 30) return json({ error: 'nickname' }, 400);
  const email = normEmail(b.email || '');
  if (!isValidEmail(email)) return json({ error: 'email' }, 400);
  const mac = normMac(b.mac || '');
  if (!mac) return json({ error: 'mac' }, 400);

  const found = await sb(env, `devices?mac=eq.${encodeURIComponent(mac)}&status=eq.active&select=id,name,owner_email`);
  if (!found.ok) return json({ error: 'db' }, 502);
  const rows = await found.json();
  const mine = rows.find((r) => normEmail(r.owner_email) === email);
  if (rows.length && !mine) return json({ error: 'mac_in_use' }, 409);

  const now = new Date().toISOString();
  const userAgent = (request.headers.get('User-Agent') || '').slice(0, 200);
  let id;
  if (mine) {
    id = mine.id;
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
      body: JSON.stringify({ name: nickname, mac, owner_email: email, status: 'active', enrolled_at: now, user_agent: userAgent }),
    });
    if (!ins.ok) return json({ error: 'db' }, 502);
    const created = await ins.json();
    id = created[0]?.id;
    if (!id) return json({ error: 'db' }, 502);
  }

  return json({ ok: true, nickname, email, mac }, 200, {
    'Set-Cookie': [await makeDeviceCookie(env, id), await makeSessionCookie(env, email, 'device')],
  });
}
