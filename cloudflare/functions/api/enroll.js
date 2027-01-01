import { json, sb, sha256Hex, hmac, allowedSession, normEmail } from '../../lib/util.js';

// 초대된 Google 계정으로 로그인한 상태에서, 관리자가 발급한 일회용 코드를
// 입력한 장비를 '등록된 장비'로 만들고 장비 쿠키를 심습니다.
// 장비에 소유자 이메일이 지정돼 있으면 세션 이메일과 같아야 합니다.
export async function onRequestPost({ request, env }) {
  const session = await allowedSession(request, env);
  if (!session) return json({ error: 'auth' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 8) return json({ error: 'invalid' }, 400);
  const hash = await sha256Hex(code + ':' + env.DEVICE_SECRET);
  const now = new Date().toISOString();
  const r = await sb(env, `devices?status=eq.pending&enroll_code_hash=eq.${hash}&enroll_expires_at=gt.${encodeURIComponent(now)}&select=id,owner_email`);
  const rows = r.ok ? await r.json() : [];
  if (!rows.length) return json({ error: 'invalid' }, 400);
  const device = rows[0];
  if (device.owner_email && normEmail(device.owner_email) !== session.email) return json({ error: 'owner_mismatch' }, 403);
  const u = await sb(env, `devices?id=eq.${device.id}&status=eq.pending`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status: 'active', enroll_code_hash: null, enroll_expires_at: null, enrolled_at: now, user_agent: (request.headers.get('User-Agent') || '').slice(0, 200) }),
  });
  if (!u.ok) return json({ error: 'server' }, 500);
  const sig = await hmac(env.DEVICE_SECRET, device.id);
  const maxAge = 31536000; // 1년. 로그인 세션(7일)이 끝나도 장비 등록은 유지됩니다.
  const expires = new Date(Date.now() + maxAge * 1000).toUTCString();
  return json({ ok: true }, 200, { 'Set-Cookie': `dev=${device.id}.${sig}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}; Expires=${expires}` });
}
