// Supabase/GitHub를 모의(mock)로 대체해 장비 등록·접속 검사 흐름을 점검합니다.
import assert from 'node:assert/strict';
import { onRequest as middleware } from '../functions/_middleware.js';
import { onRequestPost as enroll } from '../functions/api/enroll.js';
import { onRequestPost as adminLogin } from '../functions/api/admin/login.js';
import * as devices from '../functions/api/admin/devices.js';
import { onRequestGet as issues } from '../functions/api/issues.js';

const db = [];
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url); const m = (init.method || 'GET').toUpperCase();
  if (u.pathname === '/auth/v1/token') { const b = JSON.parse(init.body); const users = { 'admin@x.com': 'pw1', 'guest@x.com': 'pw2' }; return users[b.email] === b.password ? Response.json({ access_token: 'jwt:' + b.email, expires_in: 3600 }) : new Response('{}', { status: 400 }); }
  if (u.pathname === '/auth/v1/user') { const t = (init.headers.Authorization || '').replace('Bearer ', ''); return t.startsWith('jwt:') ? Response.json({ email: t.slice(4) }) : new Response('{}', { status: 401 }); }
  if (u.pathname === '/rest/v1/devices') {
    const f = [...u.searchParams].filter(([k]) => !['select', 'order'].includes(k));
    const match = (r) => f.every(([k, v]) => { const [op, ...rest] = v.split('.'); const val = rest.join('.'); const x = r[k]; return op === 'eq' ? String(x) === val : op === 'gt' ? !!x && x > val : true; });
    if (m === 'GET') return Response.json(db.filter(match));
    if (m === 'POST') { db.push({ id: crypto.randomUUID(), status: 'pending', created_at: new Date().toISOString(), ...JSON.parse(init.body) }); return new Response(null, { status: 201 }); }
    if (m === 'PATCH') { db.filter(match).forEach((r) => Object.assign(r, JSON.parse(init.body))); return new Response(null, { status: 204 }); }
  }
  if (url.startsWith('https://api.github.com')) return Response.json([{ number: 1, title: 't', body_html: '<p>x</p>' }]);
  return new Response('?', { status: 404 });
};

const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_KEY: 'sb_secret_test', DEVICE_SECRET: 'test-secret-test-secret-test-secret', ADMIN_EMAILS: 'admin@x.com', DEVICE_CACHE_MS: '0' };
const req = (path, { method = 'GET', body, cookie } = {}) => new Request('https://site.test' + path, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
const gate = (path, cookie) => middleware({ request: req(path, { cookie }), env, next: async () => new Response('PAGE') });
const cookieOf = (res) => res.headers.get('Set-Cookie').split(';')[0];
let n = 0; const ok = (name) => console.log(`ok ${++n} - ${name}`);

assert.equal((await gate('/')).status, 302); assert.match((await gate('/')).headers.get('Location'), /\/gate\.html$/); ok('등록 안 된 장비는 /gate.html 로 이동');
assert.equal((await gate('/api/issues')).status, 401); ok('등록 안 된 장비는 API도 401');
assert.equal((await gate('/gate.html')).status, 200); ok('인증 페이지는 열려 있음');

assert.equal((await devices.onRequestPost({ request: req('/api/admin/devices', { method: 'POST', body: { name: 'x' } }), env })).status, 401); ok('관리자 로그인 없이 장비 등록 불가');
assert.equal((await adminLogin({ request: req('/api/admin/login', { method: 'POST', body: { email: 'admin@x.com', password: 'bad' } }), env })).status, 401); ok('관리자 비밀번호 오류 거부');
assert.equal((await adminLogin({ request: req('/api/admin/login', { method: 'POST', body: { email: 'guest@x.com', password: 'pw2' } }), env })).status, 403); ok('관리자 목록에 없는 계정 거부');
const lg = await adminLogin({ request: req('/api/admin/login', { method: 'POST', body: { email: 'admin@x.com', password: 'pw1' } }), env });
assert.equal(lg.status, 200); const adm = cookieOf(lg); ok('관리자 로그인');

const bad = await devices.onRequestPost({ request: req('/api/admin/devices', { method: 'POST', body: { name: 'PC', mac: 'zz' }, cookie: adm }), env }); assert.equal(bad.status, 400); ok('MAC 형식 검증');
const add = await devices.onRequestPost({ request: req('/api/admin/devices', { method: 'POST', body: { name: '내 노트북', mac: 'aa-bb-cc-dd-ee-ff' }, cookie: adm }), env });
const { code } = await add.json(); assert.match(code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/); assert.equal(db[0].mac, 'AA:BB:CC:DD:EE:FF'); assert.equal(db[0].status, 'pending'); ok('등록 코드 발급, MAC 정규화, 코드 원문은 DB에 없음: ' + !JSON.stringify(db).includes(code.replace('-', '')));

assert.equal((await enroll({ request: req('/api/enroll', { method: 'POST', body: { code: 'AAAAA-BBBBB' } }), env })).status, 400); ok('틀린 코드 거부');
const en = await enroll({ request: req('/api/enroll', { method: 'POST', body: { code: code.toLowerCase() } }), env });
assert.equal(en.status, 200); const dev = cookieOf(en); assert.match(en.headers.get('Set-Cookie'), /HttpOnly.*Secure.*SameSite=Strict/); assert.equal(db[0].status, 'active'); ok('올바른 코드로 장비 등록 + 보안 쿠키');
assert.equal((await enroll({ request: req('/api/enroll', { method: 'POST', body: { code } }), env })).status, 400); ok('코드는 한 번만 사용 가능');

assert.equal((await gate('/', dev)).status, 200); assert.equal((await gate('/api/issues', dev)).status, 200); ok('등록된 장비는 접속 가능');
const [id] = dev.slice(4).split('.'); assert.equal((await gate('/', 'dev=' + id + '.forged')).status, 302); ok('위조한 쿠키 거부');
const iss = await issues({ env }); assert.equal(iss.status, 200); ok('이슈 API(GitHub 모의) 응답');

const list = await devices.onRequestGet({ request: req('/api/admin/devices', { cookie: adm }), env }); assert.equal(list.status, 200); ok('관리자 장비 목록');
assert.equal((await devices.onRequestDelete({ request: req('/api/admin/devices?id=' + id, { method: 'DELETE', cookie: adm }), env })).status, 200);
assert.equal((await gate('/', dev)).status, 302); ok('장비 해제 후 접속 차단');
console.log(`\n${n} checks passed`);
