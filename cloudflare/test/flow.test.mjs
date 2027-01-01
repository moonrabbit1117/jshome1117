// Supabase/GitHub를 모의(mock)로 대체해 별명·이메일 최초 등록 + 버튼 로그인 흐름을 점검합니다.
import assert from 'node:assert/strict';
import { onRequest as middleware } from '../functions/_middleware.js';
import { onRequestPost as register } from '../functions/api/register.js';
import { onRequestPost as quickLogin } from '../functions/api/quick-login.js';
import { onRequestPost as enroll } from '../functions/api/enroll.js';
import { onRequestPost as session } from '../functions/api/session.js';
import { onRequestGet as me } from '../functions/api/me.js';
import { onRequestPost as logout } from '../functions/api/logout.js';
import { onRequestGet as config } from '../functions/api/config.js';
import { onRequestPost as oldAdminLogin } from '../functions/api/admin/login.js';
import { onRequestPost as invite } from '../functions/api/admin/invite.js';
import * as invites from '../functions/api/admin/invites.js';
import * as devices from '../functions/api/admin/devices.js';
import { onRequestGet as issues } from '../functions/api/issues.js';
import * as study from '../functions/api/study.js';

const tables = { devices: [], allowed_users: [], study_answers: [] };
const inviteCalls = [];
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url); const m = (init.method || 'GET').toUpperCase();
  if (u.pathname === '/auth/v1/user') {
    const t = (init.headers.Authorization || '').replace('Bearer ', '');
    if (!t.startsWith('jwt:')) return new Response('{}', { status: 401 });
    const email = t.slice(4);
    return Response.json(email.endsWith(':unverified')
      ? { email: email.slice(0, -11) }
      : { email, email_confirmed_at: new Date().toISOString() });
  }
  if (u.pathname === '/auth/v1/invite') {
    const b = JSON.parse(init.body); inviteCalls.push({ email: b.email, redirect: u.searchParams.get('redirect_to') });
    if (b.email.startsWith('smtp@')) return Response.json({ code: 'email_address_not_authorized', msg: 'Email address not authorized' }, { status: 400 });
    if (b.email.startsWith('rate@')) return Response.json({ code: 'over_email_send_rate_limit', msg: 'rate limit' }, { status: 429 });
    if (b.email.startsWith('exists@')) return Response.json({ code: 'email_exists', msg: 'User already registered' }, { status: 422 });
    return Response.json({ id: crypto.randomUUID(), email: b.email });
  }
  const table = u.pathname.replace('/rest/v1/', '');
  if (tables[table]) {
    const rows = tables[table];
    const f = [...u.searchParams].filter(([k]) => !['select', 'order', 'on_conflict'].includes(k));
    const match = (r) => f.every(([k, v]) => { const [op, ...rest] = v.split('.'); const val = rest.join('.'); const x = r[k]; return op === 'eq' ? String(x) === val : op === 'gt' ? !!x && x > val : op === 'gte' ? !!x && x >= val : op === 'lt' ? !!x && x < val : true; });
    if (m === 'GET') return Response.json(rows.filter(match));
    if (m === 'POST') {
      const body = JSON.parse(init.body);
      const row = { id: crypto.randomUUID(), status: table === 'devices' ? 'pending' : 'invited', created_at: new Date().toISOString(), ...body };
      rows.push(row);
      return (init.headers?.Prefer || '').includes('return=representation')
        ? Response.json([row], { status: 201 })
        : new Response(null, { status: 201 });
    }
    if (m === 'PATCH') { const hit = rows.filter(match); hit.forEach((r) => Object.assign(r, JSON.parse(init.body)));
      return (init.headers?.Prefer || '').includes('return=representation') ? Response.json(hit) : new Response(null, { status: 204 }); }
    if (m === 'DELETE') {
      const hit = rows.filter(match);
      tables[table] = rows.filter((r) => !hit.includes(r));
      return new Response(null, { status: 204 });
    }
  }
  if (url.startsWith('https://api.github.com')) return Response.json([
    { number: 101, title: '[2026-12-28] 소프트웨어 설계 - 결합도', html_url: 'https://github.com/naute0/study/issues/101', created_at: '2026-12-28T00:00:00Z',
      body: '결합도가 가장 약한 것은?\n① 내용 결합도\n② 공통 결합도\n③ 외부 결합도\n④ 자료 결합도\n정답: ④ 자료 결합도' },
    { number: 102, title: '[2026-12-28] 데이터베이스', html_url: 'https://github.com/naute0/study/issues/102', created_at: '2026-12-28T00:00:00Z',
      body: '부분 함수 종속을 제거하는 정규형은?\n① 1NF\n② 2NF\n③ 3NF\n④ BCNF\n정답: ②' },
    { number: 103, title: '[2026-12-28] 네트워크 - 주관식', html_url: 'https://github.com/naute0/study/issues/103', created_at: '2026-12-28T00:00:00Z',
      body: 'HTTPS 기본 포트 번호를 쓰시오.\n정답: 443' },
  ]);
  return new Response('?', { status: 404 });
};

const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_KEY: 'sb_secret_test', DEVICE_SECRET: 'test-secret-test-secret-test-secret', ADMIN_EMAILS: 'admin@x.com' };
const req = (path, { method = 'GET', body, cookie } = {}) => new Request('https://site.test' + path, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
const gate = (path, cookie) => middleware({ request: req(path, { cookie }), env, next: async () => new Response('PAGE') });
const cookiesOf = (res) => Object.fromEntries(res.headers.getSetCookie().map((c) => { const [pair] = c.split(';'); const i = pair.indexOf('='); return [pair.slice(0, i), pair]; }));
const googleLogin = (email) => session({ request: req('/api/session', { method: 'POST', body: { access_token: 'jwt:' + email } }), env });
let n = 0; const ok = (name) => console.log(`ok ${++n} - ${name}`);

// 설정/열린 경로/옛 방식 비활성화
const cfg = await (await config({ env })).json();
assert.equal(cfg.supabaseUrl, env.SUPABASE_URL); assert.equal(cfg.supabaseAnonKey, 'anon'); ok('/api/config는 공개 값만 반환');
assert.equal((await gate('/')).status, 302); assert.match((await gate('/')).headers.get('Location'), /\/gate$/); ok('로그인 없이는 /gate 로 이동');
assert.equal((await gate('/api/issues')).status, 401); ok('로그인 없이는 API도 401');
for (const p of ['/colors.css', '/gate', '/admin', '/auth/callback']) assert.equal((await gate(p)).status, 200);
ok('게이트/어드민/콜백 페이지는 열려 있음');
const cookieRes = await middleware({ request: req('/api/register', { method: 'POST' }), env, next: async () => new Response('{}', { headers: { 'Set-Cookie': 'dev=x.y; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=31536000' } }) });
assert.match(cookieRes.headers.get('Set-Cookie') || '', /dev=x\.y.*Max-Age=31536000/); ok('미들웨어가 Set-Cookie를 보존함');
assert.equal(oldAdminLogin().status, 410); assert.equal(enroll().status, 410);
ok('옛 비밀번호/등록 코드 방식은 410으로 비활성화');

// 관리자 Google 로그인만 허용
assert.equal((await googleLogin('member@x.com')).status, 403); ok('관리자가 아닌 Google 계정은 세션 발급 거부');
const admRes = await googleLogin('admin@x.com'); assert.equal(admRes.status, 200);
const adm = cookiesOf(admRes).sess;
assert.equal((await gate('/', adm)).status, 302); ok('관리자라도 장비 미등록이면 본문 접속 불가');
const meAdm = await (await me({ request: req('/api/me', { cookie: adm }), env })).json();
assert.equal(meAdm.email, 'admin@x.com'); assert.equal(meAdm.isAdmin, true); ok('/api/me 관리자 확인');

// 초대 관리: 메일 발송 + 목록 추가, 오류는 그대로 노출
assert.equal((await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'member@x.com' } }), env })).status, 401); ok('관리자 세션 없이 초대 불가');
const inv = await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'Member@X.com', role: 'member' }, cookie: adm }), env });
const invBody = await inv.json(); assert.equal(inv.status, 200); assert.equal(invBody.emailSent, true); assert.equal(invBody.email, 'member@x.com');
assert.equal(inviteCalls.at(-1).redirect, 'https://site.test/gate');
assert.equal(tables.allowed_users.find((u) => u.email === 'member@x.com').status, 'invited'); ok('초대 메일 발송 + 초대 목록 추가');
const smtpErr = await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'smtp@x.com' }, cookie: adm }), env });
assert.equal(smtpErr.status, 502); assert.equal((await smtpErr.json()).error, 'email_not_authorized');
assert.ok(!tables.allowed_users.some((u) => u.email === 'smtp@x.com')); ok('SMTP 오류를 성공으로 위장하지 않음');
assert.equal((await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'rate@x.com' }, cookie: adm }), env })).status, 429); ok('메일 한도 오류 구분');
const exists = await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'exists@x.com', role: 'admin' }, cookie: adm }), env });
const existsBody = await exists.json(); assert.equal(exists.status, 200); assert.equal(existsBody.emailSent, false); assert.equal(existsBody.alreadyRegistered, true);
assert.equal(tables.allowed_users.find((u) => u.email === 'exists@x.com').role, 'admin'); ok('이미 가입된 계정은 메일 없이 목록에 추가');
assert.equal((await register({ request: req('/api/register', { method: 'POST', body: { nickname: '낯선', email: 'stranger@x.com' } }), env })).status, 403); ok('초대되지 않은 이메일은 등록 불가');

// 최초 등록: 별명+이메일 입력 즉시 로그인
assert.equal((await register({ request: req('/api/register', { method: 'POST', body: { nickname: '', email: 'member@x.com' } }), env })).status, 400); ok('별명 없으면 등록 거부');
assert.equal((await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'bad' } }), env })).status, 400); ok('이메일 형식 검증');
const reg = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'Member@X.com' } }), env });
assert.equal(reg.status, 200);
const regCookies = cookiesOf(reg);
assert.ok(regCookies.dev && regCookies.sess);
assert.match(reg.headers.getSetCookie().join('\n'), /dev=[^;]+; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=31536000; Expires=/);
assert.equal(tables.devices.length, 1);
assert.equal(tables.devices[0].name, '멤버'); assert.ok(!('mac' in tables.devices[0]));
assert.equal(tables.devices[0].owner_email, 'member@x.com'); assert.equal(tables.devices[0].status, 'active');
assert.equal(tables.allowed_users.find((u) => u.email === 'member@x.com').status, 'active');
assert.ok(tables.allowed_users.find((u) => u.email === 'member@x.com').last_login_at);
ok('최초 입력 즉시 등록+로그인, 초대 상태 활성 전환');
let mem = regCookies.sess; const dev = regCookies.dev;
assert.equal((await gate('/', dev)).status, 302); ok('장비 쿠키만으로는 부족, 세션도 필요');
assert.equal((await gate('/', mem)).status, 302); ok('세션만으로는 부족, 장비도 필요');
assert.equal((await gate('/', mem + '; ' + dev)).status, 200);
assert.equal((await gate('/api/issues', mem + '; ' + dev)).status, 200); ok('등록 직후 본문 접속 가능');
const [devId] = dev.slice(4).split('.');
assert.equal((await gate('/', mem + '; dev=' + devId + '.forged')).status, 302); ok('위조한 장비 쿠키 거부');
assert.equal((await gate('/', 'sess=forged.sig; ' + dev)).status, 302); ok('위조한 세션 쿠키 거부');

// 로그아웃 후에는 "로그인 하기" 버튼만으로 재로그인
const lo = logout(); assert.match(lo.headers.get('Set-Cookie'), /sess=;.*Max-Age=0/); ok('로그아웃은 세션 쿠키만 삭제');
const meDev = await (await me({ request: req('/api/me', { cookie: dev }), env })).json();
assert.equal(meDev.deviceRegistered, true); assert.equal(meDev.nickname, '멤버'); assert.equal(meDev.loggedIn, false);
ok('/api/me가 등록된 장비와 별명을 알려줌');
assert.equal((await quickLogin({ request: req('/api/quick-login', { method: 'POST' }), env })).status, 401); ok('장비 쿠키 없으면 버튼 로그인 불가');
const quick = await quickLogin({ request: req('/api/quick-login', { method: 'POST', cookie: dev }), env });
assert.equal(quick.status, 200); mem = cookiesOf(quick).sess;
assert.equal((await gate('/', mem + '; ' + dev)).status, 200); ok('버튼만으로 다시 로그인 가능');

// 한 사용자에게 장비 n개, 같은 브라우저 재입력은 기존 기록 재사용
const reg2 = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com' } }), env });
assert.equal(reg2.status, 200);
assert.equal(tables.devices.filter((d) => d.owner_email === 'member@x.com').length, 2); ok('한 사용자에게 장비 여러 개 등록 가능');
const regAgain = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com' }, cookie: dev }), env });
assert.equal(regAgain.status, 200); assert.equal(tables.devices.length, 2);
assert.equal(cookiesOf(regAgain).dev, dev); ok('같은 브라우저에서 다시 입력하면 기존 장비 기록 재사용');

// 버튼 로그인 세션은 관리자 이메일이어도 관리자 권한 없음
const regAdmin = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '관리자', email: 'admin@x.com' } }), env });
const admDeviceSess = cookiesOf(regAdmin).sess;
assert.equal((await devices.onRequestGet({ request: req('/api/admin/devices', { cookie: admDeviceSess }), env })).status, 401);
assert.equal((await devices.onRequestGet({ request: req('/api/admin/devices', { cookie: mem }), env })).status, 401);
ok('버튼 로그인 세션으로는 어드민 API 사용 불가');

// 관리자: 목록, 삭제하면 로그인 중이어도 즉시 차단
const list = await devices.onRequestGet({ request: req('/api/admin/devices', { cookie: adm }), env });
assert.equal(list.status, 200); assert.equal((await list.json()).length, 3); ok('관리자 장비 목록');
assert.equal(devices.onRequestPost().status, 410); ok('관리자 직접 추가는 없음');
assert.equal((await gate('/', mem + '; ' + dev)).status, 200);
assert.equal((await devices.onRequestDelete({ request: req('/api/admin/devices?id=' + devId, { method: 'DELETE', cookie: adm }), env })).status, 200);
assert.ok(!tables.devices.some((d) => d.id === devId));
assert.equal((await gate('/', mem + '; ' + dev)).status, 302); ok('장비 등록 삭제 후 로그인 중이어도 즉시 접속 차단');
assert.equal((await quickLogin({ request: req('/api/quick-login', { method: 'POST', cookie: dev }), env })).status, 401);
ok('삭제된 장비로는 버튼 로그인도 불가');

// 초대 관리: 비활성화하면 즉시 차단, 활성화하면 복구, 본인 계정 보호
const invList = await invites.onRequestGet({ request: req('/api/admin/invites', { cookie: adm }), env });
assert.equal(invList.status, 200); assert.ok((await invList.json()).length >= 2); ok('관리자 초대 목록');
assert.equal((await invites.onRequestPatch({ request: req('/api/admin/invites', { method: 'PATCH', body: { email: 'admin@x.com', status: 'revoked' }, cookie: adm }), env })).status, 400);
assert.equal((await invites.onRequestDelete({ request: req('/api/admin/invites?email=admin@x.com', { method: 'DELETE', cookie: adm }), env })).status, 400);
ok('본인 계정 비활성화/삭제 방지');
const regMember2 = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com' }, cookie: cookiesOf(reg2).dev }), env });
const memSess = cookiesOf(regMember2).sess; const memDev = cookiesOf(regMember2).dev;
assert.equal((await gate('/', memSess + '; ' + memDev)).status, 200);
assert.equal((await invites.onRequestPatch({ request: req('/api/admin/invites', { method: 'PATCH', body: { email: 'member@x.com', status: 'revoked' }, cookie: adm }), env })).status, 200);
assert.equal((await gate('/', memSess + '; ' + memDev)).status, 302); ok('비활성화 후 로그인 중이어도 즉시 접속 차단');
assert.equal((await quickLogin({ request: req('/api/quick-login', { method: 'POST', cookie: memDev }), env })).status, 403); ok('비활성 계정은 버튼 로그인도 불가');
assert.equal((await invites.onRequestPatch({ request: req('/api/admin/invites', { method: 'PATCH', body: { email: 'member@x.com', status: 'active', role: 'admin' }, cookie: adm }), env })).status, 200);
assert.equal((await gate('/', memSess + '; ' + memDev)).status, 200); ok('활성화하면 다시 접속 가능');
const memGoogle = await googleLogin('member@x.com'); assert.equal(memGoogle.status, 200); ok('초대 목록 관리자는 Google 관리자 로그인 가능');
assert.equal((await invites.onRequestPatch({ request: req('/api/admin/invites', { method: 'PATCH', body: { email: 'member@x.com', role: 'member' }, cookie: adm }), env })).status, 200);
assert.equal((await googleLogin('member@x.com')).status, 403); ok('사용자로 변경하면 관리자 로그인 불가');

// 매일 3문제 학습 기록: 정답 비노출, 서버 채점, 본인 기록만
const reg3 = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com' }, cookie: cookiesOf(reg2).dev }), env });
const mem2 = cookiesOf(reg3).sess; const dev2 = cookiesOf(reg3).dev;
assert.equal((await gate('/study')).status, 302); ok('학습 페이지는 로그인 필요');
assert.equal((await gate('/study', mem2 + '; ' + dev2)).status, 200); ok('등록 장비면 학습 페이지 접속 가능');
assert.equal((await study.onRequestGet({ request: req('/api/study'), env })).status, 401); ok('로그인 없이 학습 API 불가');
const st = await (await study.onRequestGet({ request: req('/api/study?date=2026-12-28', { cookie: mem2 }), env })).json();
assert.equal(st.questions.length, 3); assert.ok(!JSON.stringify(st.questions).includes('"answer"')); assert.equal(st.repo, 'naute0/study'); assert.ok(!('title' in st.questions[0]) && !('url' in st.questions[0]) && !('date' in st.questions[0]));
  const { parseIssue } = await import('../lib/github-issues.js');
  const parsed = parseIssue({ number: 999, title: '[2026-12-29] 테스트', created_at: '2026-12-29T00:00:00Z', html_url: 'https://github.com/x/y/issues/999', body: '문제 본문입니다.\n① 하나\n② 둘\n## 참고 출처\n어떤 책 123쪽\n정답: ①' });
  assert.ok(!parsed.question.includes('참고 출처') && !parsed.question.includes('어떤 책'));
assert.ok(!JSON.stringify(st).includes('자료 결합도\",\"answer')); ok('naute GitHub 이슈 문제, 목록에 정답이 없음');
const wrong = await (await study.onRequestPost({ request: req('/api/study', { method: 'POST', body: { question_id: 'gh-101', answer: '내용 결합도' }, cookie: mem2 }), env })).json();
assert.equal(wrong.isCorrect, false); assert.equal(wrong.correctAnswer, '자료 결합도'); ok('오답 채점 + 채점 후 정답 공개');
const right = await (await study.onRequestPost({ request: req('/api/study', { method: 'POST', body: { question_id: 'gh-103', answer: ' 443 ' }, cookie: mem2 }), env })).json();
assert.equal(right.isCorrect, true); ok('주관식 정답 채점(공백 무시)');
assert.equal((await study.onRequestPost({ request: req('/api/study', { method: 'POST', body: { question_id: 'nope', answer: 'x' }, cookie: mem2 }), env })).status, 400); ok('없는 문제 거부');
const cm = await study.onRequestPost({ request: req('/api/study', { method: 'POST', body: { question_id: 'gh-101', comment: '결합도는 약할수록 좋다' }, cookie: mem2 }), env });
assert.equal(cm.status, 200); assert.equal(tables.study_answers.find((a) => a.question_id === 'gh-101').comment, '결합도는 약할수록 좋다'); ok('코멘트 저장');
const stAdm = await (await study.onRequestGet({ request: req('/api/study?date=2026-12-28', { cookie: adm }), env })).json();
assert.equal(stAdm.answers.length, 0); ok('다른 사용자의 답안 기록은 보이지 않음');
const st2 = await (await study.onRequestGet({ request: req('/api/study?date=2026-12-28&month=2026-12', { cookie: mem2 }), env })).json();
assert.equal(st2.answers.length, 2); assert.equal(st2.days['2026-12-28'].correct, 1); ok('월 누적 기록 조회');

// 초대 삭제: 장비까지 지워지고 즉시 차단
assert.equal((await invites.onRequestDelete({ request: req('/api/admin/invites?email=member@x.com', { method: 'DELETE', cookie: adm }), env })).status, 200);
assert.ok(!tables.allowed_users.some((u) => u.email === 'member@x.com'));
assert.ok(!tables.devices.some((d) => d.owner_email === 'member@x.com'));
assert.equal((await gate('/', mem2 + '; ' + dev2)).status, 302); ok('초대 삭제 후 장비까지 지워지고 접속 차단');

const iss = await issues({ env }); assert.equal(iss.status, 200); ok('이슈 API(GitHub 모의) 응답');
console.log(`\n${n} checks passed`);
