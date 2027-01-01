import { json, sb, adminFrom, normEmail, isValidEmail, normMac } from '../../../lib/util.js';

const COLS = 'id,name,mac,owner_email,status,created_at,enrolled_at,user_agent';

// 등록된 MAC 목록 (사용자별로 묶어 보여주는 것은 어드민 화면이 합니다)
export async function onRequestGet({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  const r = await sb(env, `devices?select=${COLS}&order=created_at.desc`);
  return r.ok ? json(await r.json()) : json({ error: 'db' }, 502);
}

// 관리자가 별명 + 이메일 + MAC을 직접 추가합니다.
// 그 사용자가 자기 브라우저에서 같은 정보를 입력하면 이 기록과 연결돼 로그인됩니다.
export async function onRequestPost({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const nickname = String(b.nickname || b.name || '').trim();
  if (!nickname || nickname.length > 30) return json({ error: 'nickname' }, 400);
  const email = normEmail(b.email || b.owner_email || '');
  if (!isValidEmail(email)) return json({ error: 'email' }, 400);
  const mac = normMac(b.mac || '');
  if (!mac) return json({ error: 'mac' }, 400);

  const found = await sb(env, `devices?mac=eq.${encodeURIComponent(mac)}&status=eq.active&select=id,owner_email`);
  if (!found.ok) return json({ error: 'db' }, 502);
  const rows = await found.json();
  if (rows.some((r) => normEmail(r.owner_email) !== email)) return json({ error: 'mac_in_use' }, 409);
  if (rows.length) return json({ ok: true, already: true });

  const r = await sb(env, 'devices', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ name: nickname, mac, owner_email: email, status: 'active', enrolled_at: new Date().toISOString() }),
  });
  return r.ok ? json({ ok: true }) : json({ error: 'db' }, 502);
}

// MAC 삭제: 기록 자체를 지웁니다. 로그인해 있던 사용자도 다음 요청부터 차단됩니다.
export async function onRequestDelete({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'id' }, 400);
  const r = await sb(env, `devices?id=eq.${id}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' },
  });
  return r.ok ? json({ ok: true }) : json({ error: 'db' }, 502);
}
