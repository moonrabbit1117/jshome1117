// Supabase/GitHub를 모의(mock)로 대체해 초대된 Google 계정 로그인 흐름을 점검합니다.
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
import * as notes from '../functions/api/notes.js';

const tables = { devices: [], allowed_users: [], study_answers: [] };
const inviteCalls = [];
let notesObject = null;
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
  if (u.pathname === '/storage/v1/bucket') return Response.json({ name: 'jshome1117-notes' });
  if (u.pathname === '/storage/v1/object/jshome1117-notes/notes.json') {
    if (m === 'GET') return notesObject === null
      ? Response.json({ error: 'not found' }, { status: 404 })
      : new Response(notesObject, { headers: { 'Content-Type': 'application/json' } });
    if (m === 'POST') { notesObject = init.body; return Response.json({ Key: 'jshome1117-notes/notes.json' }); }
  }
  const table = u.pathname.replace('/rest/v1/', '');
  if (tables[table]) {
    const rows = tables[table];
    const f = [...u.searchParams].filter(([k]) => !['select', 'order', 'on_conflict'].includes(k));
    const match = (r) => f.every(([k, v]) => { const [op, ...rest] = v.split('.'); const val = rest.join('.'); const x = r[k]; return op === 'eq' ? String(x) === val : op === 'gt' ? !!x && x > val : op === 'gte' ? !!x && x >= val : op === 'lt' ? !!x && x < val : true; });
    if (m === 'GET') return Response.json(rows.filter(match));
    if (m === 'POST') {
      const body = JSON.parse(init.body);
      const row = { id: crypto.randomUUID(), status: 'invited', created_at: new Date().toISOString(), ...body };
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
  if (url.includes('/issues/comments')) return Response.json([
    { issue_url: 'https://api.github.com/repos/naute0/study/issues/101', body: '제출 답안: ④', created_at: '2026-12-28T01:00:00Z' },
    { issue_url: 'https://api.github.com/repos/naute0/study/issues/101', body: '정답: ④ 자료 결합도', created_at: '2026-12-28T02:00:00Z' },
    { issue_url: 'https://api.github.com/repos/naute0/study/issues/102', body: '제출 답안: ②', created_at: '2026-12-28T01:00:00Z' },
  ]);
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
const cookieOf = (res) => res.headers.get('Set-Cookie').split(';')[0];
const googleLogin = (email) => session({ request: req('/api/session', { method: 'POST', body: { access_token: 'jwt:' + email } }), env });
let n = 0; const ok = (name) => console.log(`ok ${++n} - ${name}`);

// 설정/열린 경로/옛 방식 비활성화
const cfg = await (await config({ env })).json();
assert.equal(cfg.supabaseUrl, env.SUPABASE_URL); assert.equal(cfg.supabaseAnonKey, 'anon'); ok('/api/config는 공개 값만 반환');
assert.equal((await gate('/')).status, 302); assert.match((await gate('/')).headers.get('Location'), /\/gate$/); ok('로그인 없이는 /gate 로 이동');
assert.equal((await gate('/api/issues')).status, 401); ok('로그인 없이는 API도 401');
for (const p of ['/colors.css', '/gate', '/admin', '/auth/callback']) assert.equal((await gate(p)).status, 200);
ok('게이트/어드민/콜백 페이지는 열려 있음');
assert.equal(oldAdminLogin().status, 410); assert.equal(enroll().status, 410);
assert.equal(register().status, 410); assert.equal(quickLogin().status, 410); assert.equal(devices.onRequestGet().status, 410);
ok('옛 비밀번호/등록 코드/장비 등록 방식은 410으로 비활성화');

// 관리자 Google 로그인, 초대 안 된 계정 거부
assert.equal((await googleLogin('stranger@x.com')).status, 403); ok('초대되지 않은 Google 계정은 로그인 거부');
const admRes = await googleLogin('admin@x.com'); assert.equal(admRes.status, 200);
const adm = cookieOf(admRes);
assert.equal((await gate('/', adm)).status, 200); ok('관리자 Google 로그인만으로 본문 접속 가능');
const meAdm = await (await me({ request: req('/api/me', { cookie: adm }), env })).json();
assert.equal(meAdm.email, 'admin@x.com'); assert.equal(meAdm.isAdmin, true); assert.equal(meAdm.loggedIn, true); ok('/api/me 관리자 확인');
const lo = logout(); assert.match(lo.headers.get('Set-Cookie'), /sess=;.*Max-Age=0/); ok('로그아웃은 세션 쿠키 삭제');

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

// 초대된 사용자는 Google 로그인만으로 접속
const memRes = await googleLogin('member@x.com'); assert.equal(memRes.status, 200);
const mem = cookieOf(memRes);
assert.equal(tables.allowed_users.find((u) => u.email === 'member@x.com').status, 'active');
assert.ok(tables.allowed_users.find((u) => u.email === 'member@x.com').last_login_at);
assert.equal((await gate('/', mem)).status, 200);
assert.equal((await gate('/api/issues', mem)).status, 200); ok('초대된 사용자는 Google 로그인만으로 접속, 활성 전환');
assert.equal((await gate('/', 'sess=forged.sig')).status, 302); ok('위조한 세션 쿠키 거부');
assert.equal((await invites.onRequestGet({ request: req('/api/admin/invites', { cookie: mem }), env })).status, 401);
ok('일반 사용자는 어드민 API 사용 불가');

// 초대 관리: 비활성화하면 즉시 차단, 활성화하면 복구, 본인 계정 보호
const invList = await invites.onRequestGet({ request: req('/api/admin/invites', { cookie: adm }), env });
assert.equal(invList.status, 200); assert.ok((await invList.json()).length >= 2); ok('관리자 초대 목록');
assert.equal((await invites.onRequestPatch({ request: req('/api/admin/invites', { method: 'PATCH', body: { email: 'admin@x.com', status: 'revoked' }, cookie: adm }), env })).status, 400);
assert.equal((await invites.onRequestDelete({ request: req('/api/admin/invites?email=admin@x.com', { method: 'DELETE', cookie: adm }), env })).status, 400);
ok('본인 계정 비활성화/삭제 방지');
assert.equal((await invites.onRequestPatch({ request: req('/api/admin/invites', { method: 'PATCH', body: { email: 'member@x.com', status: 'revoked' }, cookie: adm }), env })).status, 200);
assert.equal((await gate('/', mem)).status, 302); ok('비활성화 후 로그인 중이어도 즉시 접속 차단');
assert.equal((await googleLogin('member@x.com')).status, 403); ok('비활성 계정은 다시 로그인 불가');
assert.equal((await invites.onRequestPatch({ request: req('/api/admin/invites', { method: 'PATCH', body: { email: 'member@x.com', status: 'active', role: 'admin' }, cookie: adm }), env })).status, 200);
assert.equal((await gate('/', mem)).status, 200); ok('활성화하면 다시 접속 가능');
const memGoogle = await googleLogin('member@x.com'); assert.equal(memGoogle.status, 200);
assert.equal((await memGoogle.json()).isAdmin, true); ok('초대 목록 관리자는 관리자 권한');
assert.equal((await invites.onRequestPatch({ request: req('/api/admin/invites', { method: 'PATCH', body: { email: 'member@x.com', role: 'member' }, cookie: adm }), env })).status, 200);
assert.equal((await (await googleLogin('member@x.com')).json()).isAdmin, false); ok('사용자로 변경하면 관리자 권한 없음');

// 매일 3문제 학습 기록: 정답 비노출, 서버 채점, 본인 기록만
assert.equal((await gate('/study')).status, 302); ok('학습 페이지는 로그인 필요');
assert.equal((await gate('/study', mem)).status, 200); ok('초대된 사용자면 학습 페이지 접속 가능');
assert.equal((await study.onRequestGet({ request: req('/api/study'), env })).status, 401); ok('로그인 없이 학습 API 불가');
const st = await (await study.onRequestGet({ request: req('/api/study?date=2026-12-28', { cookie: mem }), env })).json();
assert.equal(st.questions.length, 3); assert.ok(!JSON.stringify(st.questions).includes('"answer"')); assert.equal(st.repo, 'naute0/study'); assert.ok(!('title' in st.questions[0]) && !('url' in st.questions[0]) && !('date' in st.questions[0]));
  const { parseIssue } = await import('../lib/github-issues.js');
  const parsed = parseIssue({ number: 999, title: '[2026-12-29] 테스트', created_at: '2026-12-29T00:00:00Z', html_url: 'https://github.com/x/y/issues/999', body: '문제 본문입니다.\n① 하나\n② 둘\n## 참고 출처\n어떤 책 123쪽\n정답: ①' });
  assert.ok(!parsed.question.includes('참고 출처') && !parsed.question.includes('어떤 책'));
  const guided = parseIssue({ number: 1000, title: '[2026-11-16] 테스트', created_at: '2026-11-16T00:00:00Z', html_url: 'https://github.com/x/y/issues/1000', body: '다음 중 옳은 것은?\n① ~ ④ 중 하나를 선택하시오.\n① 하나\n② 둘\n③ 셋\n④ 넷\n정답: ②' });
  assert.deepEqual(guided.options, ['하나', '둘', '셋', '넷']); assert.equal(guided.answer, '둘');
  const commented = parseIssue({ number: 1001, title: '[2026-11-16] 테스트', created_at: '2026-11-16T00:00:00Z', html_url: 'https://github.com/x/y/issues/1001', body: '옳은 것은?\n① 하나\n② 둘\n③ 셋\n④ 넷' },
    [{ body: '내 답: ③' }, { body: '답안지\n정답: ③ 셋\n해설: …' }]);
  assert.equal(commented.answer, '셋'); assert.equal(commented.submitted, true);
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
assert.equal(st2.dateInfo['2026-12-28'].total, 3);
assert.equal(st2.dateInfo['2026-12-28'].completed, 3); ok('제출 답안 댓글 있는 날짜는 완료로 집계');

// 초대 삭제하면 즉시 차단
assert.equal((await invites.onRequestDelete({ request: req('/api/admin/invites?email=member@x.com', { method: 'DELETE', cookie: adm }), env })).status, 200);
assert.ok(!tables.allowed_users.some((u) => u.email === 'member@x.com'));
assert.equal((await gate('/', mem)).status, 302); ok('초대 삭제 후 접속 차단');

// 메모 서버 저장: 둘 다 보이고, 작성자는 계정으로 정해지고, 본인 것만 삭제
assert.equal((await notes.onRequestGet({ request: req('/api/notes'), env })).status, 401); ok('로그인 없이 메모 불가');
const n1 = await notes.onRequestPost({ request: req('/api/notes', { method: 'POST', body: { text: '퇴근할 때 우유 사 와~', author: '바다사자' }, cookie: adm }), env });
assert.equal(n1.status, 200);
const n1Body = await n1.json();
assert.equal(n1Body.notes[0].text, '퇴근할 때 우유 사 와~'); assert.equal(n1Body.notes[0].mine, true);
assert.notEqual(n1Body.notes[0].author, '바다사자'); ok('메모 저장, 작성자는 로그인 계정으로 결정');
tables.allowed_users.push({ email: 'moonrabbit1117@gmail.com', role: 'admin', status: 'active' });
const wife = cookieOf(await googleLogin('moonrabbit1117@gmail.com'));
await notes.onRequestPost({ request: req('/api/notes', { method: 'POST', body: { text: '주말에 파스타 해 먹자' }, cookie: wife }), env });
tables.allowed_users.push({ email: 'rod0528zero@gmail.com', role: 'member', status: 'active' });
const husb = cookieOf(await googleLogin('rod0528zero@gmail.com'));
const seen = await (await notes.onRequestGet({ request: req('/api/notes', { cookie: husb }), env })).json();
assert.equal(seen.notes.length, 2);
assert.equal(seen.notes.find((x) => x.text.includes('파스타')).author, '쮸쮸'); ok('상대 메모도 보임');
const wifeNote = seen.notes.find((x) => x.text.includes('파스타'));
assert.equal((await notes.onRequestDelete({ request: req('/api/notes?id=' + wifeNote.id, { method: 'DELETE', cookie: husb }), env })).status, 404);
ok('남의 메모는 삭제 불가');
assert.equal((await notes.onRequestDelete({ request: req('/api/notes?id=' + wifeNote.id, { method: 'DELETE', cookie: wife }), env })).status, 200);
ok('본인 메모 삭제');

const iss = await issues({ env }); assert.equal(iss.status, 200); ok('이슈 API(GitHub 모의) 응답');
console.log(`\n${n} checks passed`);
