import { json, sb, sha256Hex, adminFrom, normEmail, isValidEmail } from '../../../lib/util.js';

const COLS = 'id,name,mac,owner_email,status,created_at,enrolled_at,user_agent';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32자(헷갈리는 I,O,0,1 제외)

export async function onRequestGet({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  const r = await sb(env, `devices?select=${COLS}&order=created_at.desc`);
  return r.ok ? json(await r.json()) : json({ error: 'db' }, 502);
}

// 장비 이름 + MAC 주소(기록용) + 소유자 이메일을 등록하고,
// 그 장비에서 입력할 일회용 코드(15분 유효)를 발급합니다.
export async function onRequestPost({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const name = String(b.name || '').trim();
  if (!name || name.length > 40) return json({ error: 'name' }, 400);
  let mac = String(b.mac || '').trim();
  if (mac) {
    if (!/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(mac)) return json({ error: 'mac' }, 400);
    mac = mac.toUpperCase().replace(/-/g, ':');
  } else mac = null;
  let ownerEmail = normEmail(b.owner_email || b.ownerEmail || '');
  if (ownerEmail && !isValidEmail(ownerEmail)) return json({ error: 'owner_email' }, 400);
  if (!ownerEmail) ownerEmail = null;
  const code = [...crypto.getRandomValues(new Uint8Array(10))].map((x) => ALPHA[x & 31]).join('');
  const hash = await sha256Hex(code + ':' + env.DEVICE_SECRET);
  const r = await sb(env, 'devices', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ name, mac, owner_email: ownerEmail, enroll_code_hash: hash, enroll_expires_at: new Date(Date.now() + 15 * 60000).toISOString() }),
  });
  if (!r.ok) return json({ error: 'db' }, 502);
  return json({ code: code.slice(0, 5) + '-' + code.slice(5), expiresInMinutes: 15 });
}

// 장비 접속 해제(기록은 남기고 상태만 revoked)
export async function onRequestDelete({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'id' }, 400);
  const r = await sb(env, `devices?id=eq.${id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status: 'revoked', enroll_code_hash: null, enroll_expires_at: null }),
  });
  return r.ok ? json({ ok: true }) : json({ error: 'db' }, 502);
}
