import { json, sb, sbAuth, adminFrom, normEmail, isValidEmail, isAdminEmail, upsertAllowedUser } from '../../../lib/util.js';

// 관리자 전용: Supabase Auth 초대 API로 실제 초대 메일을 보냅니다.
// Supabase가 성공을 돌려줄 때만 emailSent=true 로 보고합니다.
// (기본 메일은 조직 팀원 주소로만 가므로, 일반 주소 초대에는
//  Supabase Auth의 커스텀 SMTP 설정이 필요합니다 — README 참고)
export async function onRequestPost({ request, env }) {
  const admin = await adminFrom(request, env);
  if (!admin) return json({ error: 'auth' }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const email = normEmail(b.email);
  if (!isValidEmail(email)) return json({ error: 'email' }, 400);

  // 기존 상태 확인(활성 사용자를 invited로 되돌리지 않기 위해)
  let existing = null;
  const cur = await sb(env, `allowed_users?email=eq.${encodeURIComponent(email)}&select=email,status`);
  if (cur.ok) existing = (await cur.json())[0] || null;

  const origin = new URL(request.url).origin;
  const r = await sbAuth(env, `invite?redirect_to=${encodeURIComponent(origin + '/gate')}`, {
    method: 'POST',
    body: JSON.stringify({ email, data: { invited_to: 'jshome1117' } }),
  });

  let emailSent = false;
  let alreadyRegistered = false;
  if (r.ok) {
    emailSent = true;
  } else {
    const err = await r.json().catch(() => ({}));
    const code = String(err.code || err.error_code || '');
    const msg = String(err.msg || err.message || err.error_description || '');
    if (code === 'email_exists' || code === 'user_already_exists' || /already.*regist|already.*exists/i.test(msg)) {
      alreadyRegistered = true; // 메일은 안 갔지만 이미 계정이 있어 Google 로그인 가능
    } else if (code === 'email_address_not_authorized') {
      return json({ error: 'email_not_authorized', emailSent: false, message: 'Supabase 기본 메일로는 이 주소에 보낼 수 없습니다. 커스텀 SMTP를 먼저 설정해 주세요.' }, 502);
    } else if (r.status === 429 || code === 'over_email_send_rate_limit') {
      return json({ error: 'rate_limited', emailSent: false, message: '메일 발송 한도에 걸렸습니다. 잠시 후 다시 시도해 주세요.' }, 429);
    } else {
      return json({ error: 'invite_failed', emailSent: false, message: '초대 메일 발송에 실패했습니다. (' + r.status + ' ' + (code || msg).slice(0, 120) + ')' }, 502);
    }
  }

  const up = await upsertAllowedUser(env, {
    email,
    role: isAdminEmail(env, email) ? 'admin' : 'member',
    status: existing?.status === 'active' ? 'active' : 'invited',
    invited_by: admin,
  });
  if (!up.ok) return json({ error: 'db', emailSent }, 502);
  return json({ ok: true, email, emailSent, alreadyRegistered });
}
