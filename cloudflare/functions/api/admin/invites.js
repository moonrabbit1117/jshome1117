import { json, sb, adminFrom, normEmail, isValidEmail } from '../../../lib/util.js';

const COLS = 'email,role,status,invited_by,created_at,last_login_at';

// 초대된 사용자 목록
export async function onRequestGet({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  const r = await sb(env, `allowed_users?select=${COLS}&order=created_at.asc`);
  return r.ok ? json(await r.json()) : json({ error: 'db' }, 502);
}

// 권한 변경(관리자/사용자) 또는 비활성화/활성화.
// 본인 계정은 잠금 방지를 위해 여기서 바꿀 수 없습니다.
export async function onRequestPatch({ request, env }) {
  const admin = await adminFrom(request, env);
  if (!admin) return json({ error: 'auth' }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const email = normEmail(b.email || '');
  if (!isValidEmail(email)) return json({ error: 'email' }, 400);
  if (email === admin) return json({ error: 'self', message: '본인 계정은 여기서 바꿀 수 없습니다.' }, 400);
  const fields = {};
  if (b.role === 'admin' || b.role === 'member') fields.role = b.role;
  if (b.status === 'active' || b.status === 'invited' || b.status === 'revoked') fields.status = b.status;
  if (!Object.keys(fields).length) return json({ error: 'bad' }, 400);
  const r = await sb(env, `allowed_users?email=eq.${encodeURIComponent(email)}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(fields),
  });
  return r.ok ? json({ ok: true, email, ...fields }) : json({ error: 'db' }, 502);
}

// 초대 삭제: 초대 목록과 그 사용자의 장비 등록을 모두 지웁니다.
// 로그인해 있던 사용자도 다음 요청부터 바로 차단됩니다. 본인 계정은 삭제할 수 없습니다.
export async function onRequestDelete({ request, env }) {
  const admin = await adminFrom(request, env);
  if (!admin) return json({ error: 'auth' }, 401);
  const email = normEmail(new URL(request.url).searchParams.get('email') || '');
  if (!isValidEmail(email)) return json({ error: 'email' }, 400);
  if (email === admin) return json({ error: 'self', message: '본인 계정은 삭제할 수 없습니다.' }, 400);
  const delDevices = await sb(env, `devices?owner_email=eq.${encodeURIComponent(email)}`, {
    method: 'DELETE', headers: { Prefer: 'return=minimal' },
  });
  if (!delDevices.ok) return json({ error: 'db' }, 502);
  const r = await sb(env, `allowed_users?email=eq.${encodeURIComponent(email)}`, {
    method: 'DELETE', headers: { Prefer: 'return=minimal' },
  });
  return r.ok ? json({ ok: true, email }) : json({ error: 'db' }, 502);
}
