// Supabase/GitHub를 모의(mock)로 대체해 별명·이메일·MAC 최초 등록 + 버튼 로그인 흐름을 점검합니다.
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
import * as devices from '../functions/api/admin/devices.js';
import { onRequestGet as issues } from '../functions/api/issues.js';
import * as study from '../functions/api/study.js';

const tables = { devices: [], allowed_users: [], study_answers: [] };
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
assert.equal(oldAdminLogin().status, 410); assert.equal(enroll().status, 410); assert.equal(invite().status, 410);
ok('옛 비밀번호/등록 코드/초대 방식은 410으로 비활성화');

// 관리자 Google 로그인만 허용
assert.equal((await googleLogin('member@x.com')).status, 403); ok('관리자가 아닌 Google 계정은 세션 발급 거부');
const admRes = await googleLogin('admin@x.com'); assert.equal(admRes.status, 200);
const adm = cookiesOf(admRes).sess;
assert.equal((await gate('/', adm)).status, 302); ok('관리자라도 MAC 미등록이면 본문 접속 불가');
const meAdm = await (await me({ request: req('/api/me', { cookie: adm }), env })).json();
assert.equal(meAdm.email, 'admin@x.com'); assert.equal(meAdm.isAdmin, true); ok('/api/me 관리자 확인');

// 최초 등록: 별명+이메일+MAC 입력 즉시 로그인
assert.equal((await register({ request: req('/api/register', { method: 'POST', body: { nickname: '', email: 'member@x.com', mac: 'AA:BB:CC:DD:EE:FF' } }), env })).status, 400); ok('별명 없으면 등록 거부');
assert.equal((await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'bad', mac: 'AA:BB:CC:DD:EE:FF' } }), env })).status, 400); ok('이메일 형식 검증');
assert.equal((await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com', mac: 'zz' } }), env })).status, 400); ok('MAC 형식 검증');
const reg = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'Member@X.com', mac: 'aa-bb-cc-dd-ee-ff' } }), env });
assert.equal(reg.status, 200);
const regCookies = cookiesOf(reg);
assert.ok(regCookies.dev && regCookies.sess);
assert.match(reg.headers.getSetCookie().join('\n'), /dev=[^;]+; HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=31536000; Expires=/);
assert.equal(tables.devices.length, 1);
assert.equal(tables.devices[0].name, '멤버'); assert.equal(tables.devices[0].mac, 'AA:BB:CC:DD:EE:FF');
assert.equal(tables.devices[0].owner_email, 'member@x.com'); assert.equal(tables.devices[0].status, 'active');
ok('최초 입력 즉시 등록+로그인, 별명/이메일/MAC 정규화 저장');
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

// 한 사용자에게 MAC n개, 같은 MAC 재입력은 재사용, 다른 이메일은 거부
const reg2 = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com', mac: '11:22:33:44:55:66' } }), env });
assert.equal(reg2.status, 200);
assert.equal(tables.devices.filter((d) => d.owner_email === 'member@x.com').length, 2); ok('한 사용자에게 MAC 여러 개 등록 가능');
const regAgain = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com', mac: 'AABBCCDDEEFF' } }), env });
assert.equal(regAgain.status, 200); assert.equal(tables.devices.length, 2);
assert.equal(cookiesOf(regAgain).dev, dev); ok('쿠키를 지운 뒤 같은 정보 재입력 시 기존 MAC 기록 재사용');
assert.equal((await register({ request: req('/api/register', { method: 'POST', body: { nickname: '남', email: 'other@x.com', mac: 'AA:BB:CC:DD:EE:FF' } }), env })).status, 409);
ok('같은 MAC을 다른 이메일로 등록하면 거부');

// 버튼 로그인 세션은 관리자 이메일이어도 관리자 권한 없음
const regAdmin = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '관리자', email: 'admin@x.com', mac: '22:33:44:55:66:77' } }), env });
const admDeviceSess = cookiesOf(regAdmin).sess;
assert.equal((await devices.onRequestGet({ request: req('/api/admin/devices', { cookie: admDeviceSess }), env })).status, 401);
assert.equal((await devices.onRequestGet({ request: req('/api/admin/devices', { cookie: mem }), env })).status, 401);
ok('버튼 로그인 세션으로는 어드민 API 사용 불가');

// 관리자: 목록, 직접 추가, 삭제하면 로그인 중이어도 즉시 차단
const list = await devices.onRequestGet({ request: req('/api/admin/devices', { cookie: adm }), env });
assert.equal(list.status, 200); assert.equal((await list.json()).length, 3); ok('관리자 MAC 목록');
const add = await devices.onRequestPost({ request: req('/api/admin/devices', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com', mac: '33-44-55-66-77-88' } }), env });
assert.equal(add.status, 401); ok('관리자 세션 없이 MAC 추가 불가');
const add2 = await devices.onRequestPost({ request: req('/api/admin/devices', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com', mac: '33-44-55-66-77-88' }, cookie: adm }), env });
assert.equal(add2.status, 200); assert.equal(tables.devices.length, 4); ok('관리자 MAC 직접 추가');
assert.equal((await gate('/', mem + '; ' + dev)).status, 200);
assert.equal((await devices.onRequestDelete({ request: req('/api/admin/devices?id=' + devId, { method: 'DELETE', cookie: adm }), env })).status, 200);
assert.ok(!tables.devices.some((d) => d.id === devId));
assert.equal((await gate('/', mem + '; ' + dev)).status, 302); ok('MAC 삭제 후 로그인 중이어도 즉시 접속 차단');
assert.equal((await quickLogin({ request: req('/api/quick-login', { method: 'POST', cookie: dev }), env })).status, 401);
ok('삭제된 MAC으로는 버튼 로그인도 불가');

// 매일 3문제 학습 기록: 정답 비노출, 서버 채점, 본인 기록만
const reg3 = await register({ request: req('/api/register', { method: 'POST', body: { nickname: '멤버', email: 'member@x.com', mac: '11:22:33:44:55:66' } }), env });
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

const iss = await issues({ env }); assert.equal(iss.status, 200); ok('이슈 API(GitHub 모의) 응답');
console.log(`\n${n} checks passed`);
