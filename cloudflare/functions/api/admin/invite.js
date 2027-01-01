import { json, sb, sbAuth, adminFrom, normEmail, isValidEmail } from '../../../lib/util.js';

// 사용자 초대: 초대 메일을 보내고 초대 목록(allowed_users)에 추가합니다.
// 이미 가입된 계정이면 메일은 못 보내지만 목록에는 추가합니다.
// 메일 발송이 실패하면 목록에도 추가하지 않고 오류를 그대로 알립니다.
export async function onRequestPost({ request, env }) {
  const admin = await adminFrom(request, env);
  if (!admin) return json({ error: 'auth' }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const email = normEmail(b.email || '');
  if (!isValidEmail(email)) return json({ error: 'email' }, 400);
  const role = b.role === 'admin' ? 'admin' : 'member';

  const origin = new URL(request.url).origin;
  const r = await sbAuth(env, `invite?redirect_to=${encodeURIComponent(origin + '/gate')}`, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
  let emailSent = false;
  let alreadyRegistered = false;
  if (r.ok) {
    emailSent = true;
  } else {
    const d = await r.json().catch(() => ({}));
    const code = String(d.code || d.error_code || '');
    const msg = String(d.msg || d.message || '');
    if (code === 'email_exists' || /already.*registered/i.test(msg)) {
      alreadyRegistered = true;
    } else if (code === 'email_address_not_authorized' || /not authorized/i.test(msg)) {
      return json({ error: 'email_not_authorized', message: '메일 발송 설정이 안 돼 있어 초대 메일을 보내지 못했습니다.' }, 502);
    } else if (code === 'over_email_send_rate_limit' || r.status === 429) {
      return json({ error: 'rate_limit', message: '메일 발송 한도에 걸렸습니다. 잠시 뒤 다시 시도해 주세요.' }, 429);
    } else {
      return json({ error: 'invite_failed', message: '초대 메일 발송에 실패했습니다. (' + (code || r.status) + ')' }, 502);
    }
  }

  // 기존 행이 있으면 상태(활성 등)는 유지하고 권한만 맞춥니다.
  const found = await sb(env, `allowed_users?email=eq.${encodeURIComponent(email)}&select=email,status`);
  if (!found.ok) return json({ error: 'db' }, 502);
  const existing = (await found.json())[0];
  const up = existing
    ? await sb(env, `allowed_users?email=eq.${encodeURIComponent(email)}`, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ role, ...(existing.status === 'revoked' ? { status: 'invited' } : {}) }),
      })
    : await sb(env, 'allowed_users', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ email, role, status: 'invited', invited_by: admin }),
      });
  if (!up.ok) return json({ error: 'db' }, 502);
  return json({ ok: true, email, role, emailSent, alreadyRegistered });
}
