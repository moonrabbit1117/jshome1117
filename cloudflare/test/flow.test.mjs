// Supabase/GitHub를 모의(mock)로 대체해 Google 초대 로그인 + 장비 등록 흐름을 점검합니다.
import assert from 'node:assert/strict';
import { onRequest as middleware } from '../functions/_middleware.js';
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
      const key = u.searchParams.get('on_conflict');
      const found = key && rows.find((r) => key.split(',').every((k) => r[k] === body[k]));
      if (found) Object.assign(found, body);
      else rows.push({ id: crypto.randomUUID(), status: table === 'devices' ? 'pending' : 'invited', created_at: new Date().toISOString(), ...body });
      return new Response(null, { status: 201 });
    }
    if (m === 'PATCH') { const hit = rows.filter(match); hit.forEach((r) => Object.assign(r, JSON.parse(init.body)));
      return (init.headers?.Prefer || '').includes('return=representation') ? Response.json(hit) : new Response(null, { status: 204 }); }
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

const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_KEY: 'sb_secret_test', DEVICE_SECRET: 'test-secret-test-secret-test-secret', ADMIN_EMAILS: 'admin@x.com', DEVICE_CACHE_MS: '0' };
const req = (path, { method = 'GET', body, cookie } = {}) => new Request('https://site.test' + path, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
const gate = (path, cookie) => middleware({ request: req(path, { cookie }), env, next: async () => new Response('PAGE') });
const cookieOf = (res) => res.headers.get('Set-Cookie').split(';')[0];
const login = (email) => session({ request: req('/api/session', { method: 'POST', body: { access_token: 'jwt:' + email } }), env });
let n = 0; const ok = (name) => console.log(`ok ${++n} - ${name}`);

// 설정/열린 경로/옛 비밀번호 로그인 제거
const cfg = await (await config({ env })).json();
assert.equal(cfg.supabaseUrl, env.SUPABASE_URL); assert.equal(cfg.supabaseAnonKey, 'anon'); ok('/api/config는 공개 값만 반환');
assert.equal((await gate('/')).status, 302); assert.match((await gate('/')).headers.get('Location'), /\/gate$/); ok('로그인 없이는 /gate 로 이동');
assert.equal((await gate('/api/issues')).status, 401); ok('로그인 없이는 API도 401');
for (const p of ['/colors.css', '/gate', '/admin', '/auth/callback']) assert.equal((await gate(p)).status, 200);
ok('게이트/어드민/콜백 페이지는 열려 있음');
const cookieRes = await middleware({ request: req('/api/enroll', { method: 'POST' }), env, next: async () => new Response('{}', { headers: { 'Set-Cookie': 'dev=x.y; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=31536000' } }) });
assert.match(cookieRes.headers.get('Set-Cookie') || '', /dev=x\.y.*Max-Age=31536000/); ok('미들웨어가 Set-Cookie를 보존함');
assert.equal(oldAdminLogin().status, 410); ok('옛 비밀번호 관리자 로그인은 410으로 비활성화');

// 초대되지 않은 계정 거부, 관리자 세션 발급
assert.equal((await login('stranger@x.com')).status, 403); ok('초대되지 않은 Google 계정 거부');
const admRes = await login('admin@x.com'); assert.equal(admRes.status, 200);
const admBody = await admRes.clone().json(); assert.equal(admBody.isAdmin, true); assert.equal(admBody.deviceRegistered, false);
const adm = cookieOf(admRes); assert.match(admRes.headers.get('Set-Cookie'), /HttpOnly.*Secure.*SameSite=Lax/); ok('관리자 Google 세션 발급');
assert.equal((await gate('/', adm)).status, 302); ok('관리자라도 장비 미등록이면 본문 접속 불가');
assert.equal((await gate('/admin', adm)).status, 200); ok('어드민 페이지는 장비 없이 열림(부트스트랩)');
const meAdm = await (await me({ request: req('/api/me', { cookie: adm }), env })).json();
assert.equal(meAdm.email, 'admin@x.com'); assert.equal(meAdm.isAdmin, true); ok('/api/me 관리자 확인');

// 초대 메일: 실제 발송 성공 시에만 emailSent, 오류는 그대로 노출
assert.equal((await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'member@x.com' } }), env })).status, 401); ok('관리자 세션 없이 초대 불가');
const inv = await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'Member@X.com' }, cookie: adm }), env });
const invBody = await inv.json(); assert.equal(inv.status, 200); assert.equal(invBody.emailSent, true); assert.equal(invBody.email, 'member@x.com');
assert.equal(inviteCalls.at(-1).redirect, 'https://site.test/gate');
assert.equal(tables.allowed_users.find((u) => u.email === 'member@x.com').status, 'invited'); ok('초대 메일 발송 + allowed_users 기록');

const smtpErr = await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'smtp@x.com' }, cookie: adm }), env });
assert.equal(smtpErr.status, 502); assert.equal((await smtpErr.json()).error, 'email_not_authorized');
assert.ok(!tables.allowed_users.some((u) => u.email === 'smtp@x.com')); ok('SMTP 미설정 오류를 성공으로 위장하지 않음');
const rateErr = await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'rate@x.com' }, cookie: adm }), env });
assert.equal(rateErr.status, 429); ok('메일 한도 오류 구분');
const exists = await invite({ request: req('/api/admin/invite', { method: 'POST', body: { email: 'exists@x.com' }, cookie: adm }), env });
const existsBody = await exists.json(); assert.equal(exists.status, 200); assert.equal(existsBody.emailSent, false); assert.equal(existsBody.alreadyRegistered, true); ok('이미 가입된 계정은 메일 없이 초대 목록에 추가');

// 초대된 사용자 로그인(장비 전에는 본문 불가)
const memRes = await login('member@x.com'); assert.equal(memRes.status, 200);
const mem = cookieOf(memRes);
assert.equal(tables.allowed_users.find((u) => u.email === 'member@x.com').status, 'active'); ok('초대된 사용자 로그인 시 active 전환');
assert.equal((await gate('/', mem)).status, 302); ok('초대 계정만으로는 부족, 장비도 필요');
assert.equal((await devices.onRequestPost({ request: req('/api/admin/devices', { method: 'POST', body: { name: 'x' }, cookie: mem }), env })).status, 401); ok('일반 사용자는 어드민 API 사용 불가');

// 장비 발급(owner_email) + 등록은 소유자 세션만
assert.equal((await devices.onRequestPost({ request: req('/api/admin/devices', { method: 'POST', body: { name: 'PC', mac: 'zz' }, cookie: adm }), env })).status, 400); ok('MAC 형식 검증');
assert.equal((await devices.onRequestPost({ request: req('/api/admin/devices', { method: 'POST', body: { name: 'PC', owner_email: 'bad' }, cookie: adm }), env })).status, 400); ok('소유자 이메일 형식 검증');
const add = await devices.onRequestPost({ request: req('/api/admin/devices', { method: 'POST', body: { name: '내 노트북', mac: 'aa-bb-cc-dd-ee-ff', owner_email: 'Member@X.com' }, cookie: adm }), env });
const { code } = await add.json(); assert.match(code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
assert.equal(tables.devices[0].mac, 'AA:BB:CC:DD:EE:FF'); assert.equal(tables.devices[0].owner_email, 'member@x.com');
assert.ok(!JSON.stringify(tables.devices).includes(code.replace('-', ''))); ok('등록 코드 발급, MAC/소유자 정규화, 코드 원문은 DB에 없음');

assert.equal((await enroll({ request: req('/api/enroll', { method: 'POST', body: { code } }), env })).status, 401); ok('로그인 없이 장비 등록 불가');
assert.equal((await enroll({ request: req('/api/enroll', { method: 'POST', body: { code }, cookie: adm }), env })).status, 403); ok('소유자가 아닌 계정은 장비 등록 불가(코드 미소모)');
assert.equal((await enroll({ request: req('/api/enroll', { method: 'POST', body: { code: 'AAAAA-BBBBB' }, cookie: mem }), env })).status, 400); ok('틀린 코드 거부');
const en = await enroll({ request: req('/api/enroll', { method: 'POST', body: { code: code.toLowerCase() }, cookie: mem }), env });
assert.equal(en.status, 200); const dev = cookieOf(en); assert.match(en.headers.get('Set-Cookie'), /HttpOnly.*Secure.*SameSite=Lax.*Max-Age=31536000.*Expires=/);
assert.equal(tables.devices[0].status, 'active'); ok('소유자 로그인 + 올바른 코드로 장비 등록');
assert.equal((await enroll({ request: req('/api/enroll', { method: 'POST', body: { code }, cookie: mem }), env })).status, 400); ok('코드는 한 번만 사용 가능');

// 둘 다 있어야 접속 가능
assert.equal((await gate('/', dev)).status, 302); ok('장비만으로는 부족, 세션도 필요');
assert.equal((await gate('/', mem + '; ' + dev)).status, 200);
assert.equal((await gate('/api/issues', mem + '; ' + dev)).status, 200); ok('초대 계정 + 등록 장비면 접속 가능');
const [id] = dev.slice(4).split('.');
assert.equal((await gate('/', mem + '; dev=' + id + '.forged')).status, 302); ok('위조한 장비 쿠키 거부');
assert.equal((await gate('/', 'sess=forged.sig; ' + dev)).status, 302); ok('위조한 세션 쿠키 거부');
const iss = await issues({ env }); assert.equal(iss.status, 200); ok('이슈 API(GitHub 모의) 응답');

// 매일 3문제 학습 기록: 정답 비노출, 서버 채점, 본인 기록만
assert.equal((await gate('/study')).status, 302); ok('학습 페이지는 로그인+장비 필요');
assert.equal((await gate('/study', mem + '; ' + dev)).status, 200); ok('초대 계정+장비면 학습 페이지 접속 가능');
assert.equal((await study.onRequestGet({ request: req('/api/study'), env })).status, 401); ok('로그인 없이 학습 API 불가');
const st = await (await study.onRequestGet({ request: req('/api/study?date=2026-12-28', { cookie: mem }), env })).json();
assert.equal(st.questions.length, 3); assert.ok(!JSON.stringify(st.questions).includes('"answer"')); assert.equal(st.repo, 'naute0/study'); assert.ok(!('title' in st.questions[0]) && !('url' in st.questions[0]) && !('date' in st.questions[0]));
  const { parseIssue } = await import('../lib/github-issues.js');
  const parsed = parseIssue({ number: 999, title: '[2026-12-29] 테스트', created_at: '2026-12-29T00:00:00Z', html_url: 'https://github.com/x/y/issues/999', body: '문제 본문입니다.\n① 하나\n② 둘\n## 참고 출처\n어떤 책 123쪽\n정답: ①' });
  assert.ok(!parsed.question.includes('참고 출처') && !parsed.question.includes('어떤 책'));
assert.ok(!JSON.stringify(st).includes('자료 결합도\",\"answer')); ok('naute GitHub 이슈 문제, 목록에 정답이 없음');
const wrong = await (await study.onRequestPost({ request: req('/api/study', { method: 'POST', body: { question_id: 'gh-101', answer: '내용 결합도' }, cookie: mem }), env })).json();
assert.equal(wrong.isCorrect, false); assert.equal(wrong.correctAnswer, '자료 결합도'); ok('오답 채점 + 채점 후 정답 공개');
const right = await (await study.onRequestPost({ request: req('/api/study', { method: 'POST', body: { question_id: 'gh-103', answer: ' 443 ' }, cookie: mem }), env })).json();
assert.equal(right.isCorrect, true); ok('주관식 정답 채점(공백 무시)');
assert.equal((await study.onRequestPost({ request: req('/api/study', { method: 'POST', body: { question_id: 'nope', answer: 'x' }, cookie: mem }), env })).status, 400); ok('없는 문제 거부');
const cm = await study.onRequestPost({ request: req('/api/study', { method: 'POST', body: { question_id: 'gh-101', comment: '결합도는 약할수록 좋다' }, cookie: mem }), env });
assert.equal(cm.status, 200); assert.equal(tables.study_answers.find((a) => a.question_id === 'gh-101').comment, '결합도는 약할수록 좋다'); ok('코멘트 저장');
const stAdm = await (await study.onRequestGet({ request: req('/api/study?date=2026-12-28', { cookie: adm }), env })).json();
assert.equal(stAdm.answers.length, 0); ok('다른 사용자의 답안 기록은 보이지 않음');
const st2 = await (await study.onRequestGet({ request: req('/api/study?date=2026-12-28&month=2026-12', { cookie: mem }), env })).json();
assert.equal(st2.answers.length, 2); assert.equal(st2.days['2026-12-28'].correct, 1); ok('월 누적 기록 조회');

// 초대 해제/장비 해제/로그아웃
const list = await invites.onRequestGet({ request: req('/api/admin/invites', { cookie: adm }), env }); assert.equal(list.status, 200); ok('관리자 초대 목록');
assert.equal((await invites.onRequestDelete({ request: req('/api/admin/invites?email=admin@x.com', { method: 'DELETE', cookie: adm }), env })).status, 400); ok('관리자 본인 초대 해제 방지');
assert.equal((await invites.onRequestDelete({ request: req('/api/admin/invites?email=member@x.com', { method: 'DELETE', cookie: adm }), env })).status, 200);
assert.equal((await gate('/', mem + '; ' + dev)).status, 302); ok('초대 해제 후 접속 차단');
assert.equal((await login('member@x.com')).status, 403); ok('해제된 계정은 다시 로그인 불가');

const devList = await devices.onRequestGet({ request: req('/api/admin/devices', { cookie: adm }), env }); assert.equal(devList.status, 200); ok('관리자 장비 목록');
assert.equal((await devices.onRequestDelete({ request: req('/api/admin/devices?id=' + id, { method: 'DELETE', cookie: adm }), env })).status, 200);
const lo = logout(); assert.match(lo.headers.get('Set-Cookie'), /sess=;.*Max-Age=0/); ok('로그아웃은 세션 쿠키 삭제');
console.log(`\n${n} checks passed`);
