import { json, sb, adminFrom, normEmail, isValidEmail, isAdminEmail } from '../../../lib/util.js';

const COLS = 'email,role,status,invited_by,created_at,last_login_at';

export async function onRequestGet({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  const r = await sb(env, `allowed_users?select=${COLS}&order=created_at.desc`);
  return r.ok ? json(await r.json()) : json({ error: 'db' }, 502);
}

// 초대 해제: status를 revoked로 바꿔 이후 접속을 막습니다(기록은 남김).
export async function onRequestDelete({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  const email = normEmail(new URL(request.url).searchParams.get('email'));
  if (!isValidEmail(email)) return json({ error: 'email' }, 400);
  if (isAdminEmail(env, email)) return json({ error: 'cannot_revoke_admin' }, 400);
  const r = await sb(env, `allowed_users?email=eq.${encodeURIComponent(email)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status: 'revoked' }),
  });
  return r.ok ? json({ ok: true }) : json({ error: 'db' }, 502);
}
