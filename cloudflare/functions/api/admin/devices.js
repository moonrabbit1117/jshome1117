import { json, sb, adminFrom } from '../../../lib/util.js';

const COLS = 'id,name,owner_email,status,created_at,enrolled_at,user_agent';

// 등록된 장비 목록 (사용자별로 묶어 보여주는 것은 어드민 화면이 합니다)
export async function onRequestGet({ request, env }) {
  if (!(await adminFrom(request, env))) return json({ error: 'auth' }, 401);
  // 예전 방식에서 저장됐던 값은 더 이상 수집·사용하지 않으므로 비웁니다.
  await sb(env, 'devices?mac=not.is.null', {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ mac: null }),
  }).catch(() => null);
  const r = await sb(env, `devices?select=${COLS}&order=created_at.desc`);
  return r.ok ? json(await r.json()) : json({ error: 'db' }, 502);
}

// 장비 등록은 사용자가 자기 브라우저에서 직접 합니다. 관리자 직접 추가는 없습니다.
export function onRequestPost() {
  return json({ error: 'gone' }, 410);
}

// 장비 등록 삭제: 기록 자체를 지웁니다. 로그인해 있던 사용자도 다음 요청부터 차단됩니다.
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
