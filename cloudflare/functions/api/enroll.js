import { json, sb, sha256Hex, hmac } from '../../lib/util.js';

// 관리자가 발급한 일회용 코드를 입력한 장비를 '등록된 장비'로 만들고 장비 쿠키를 심습니다.
export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 8) return json({ error: 'invalid' }, 400);
  const hash = await sha256Hex(code + ':' + env.DEVICE_SECRET);
  const now = new Date().toISOString();
  const r = await sb(env, `devices?status=eq.pending&enroll_code_hash=eq.${hash}&enroll_expires_at=gt.${encodeURIComponent(now)}&select=id`);
  const rows = r.ok ? await r.json() : [];
  if (!rows.length) return json({ error: 'invalid' }, 400);
  const id = rows[0].id;
  const u = await sb(env, `devices?id=eq.${id}&status=eq.pending`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status: 'active', enroll_code_hash: null, enroll_expires_at: null, enrolled_at: now, user_agent: (request.headers.get('User-Agent') || '').slice(0, 200) }),
  });
  if (!u.ok) return json({ error: 'server' }, 500);
  const sig = await hmac(env.DEVICE_SECRET, id);
  return json({ ok: true }, 200, { 'Set-Cookie': `dev=${id}.${sig}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=31536000` });
}
