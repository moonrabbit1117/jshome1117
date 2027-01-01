import { json, parseSession, allowedInfo } from '../../lib/util.js';

// 서로에게 남기는 말: Supabase Storage의 비공개 버킷에 notes.json으로 저장합니다.
// 초대된 사용자만 읽고 쓸 수 있고(미들웨어 + 여기서 한 번 더 검사),
// 작성자는 로그인한 이메일로 정해져 다른 사람인 척 쓸 수 없습니다.
const BUCKET = 'jshome1117-notes';
const OBJECT = 'notes.json';

function storage(env, path, init = {}) {
  const key = env.SUPABASE_SERVICE_KEY;
  return fetch(env.SUPABASE_URL + '/storage/v1/' + path, {
    ...init,
    headers: { apikey: key, Authorization: 'Bearer ' + key, ...(init.headers || {}) },
  });
}

async function ensureBucket(env) {
  await storage(env, 'bucket', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  }).catch(() => null); // 이미 있으면 오류가 나지만 무시합니다.
}

async function readNotes(env) {
  const r = await storage(env, `object/${BUCKET}/${OBJECT}`);
  if (r.status === 404 || r.status === 400) return [];
  if (!r.ok) throw new Error('storage_read');
  const data = await r.json().catch(() => []);
  return Array.isArray(data) ? data : [];
}

async function writeNotes(env, notes) {
  await ensureBucket(env);
  const r = await storage(env, `object/${BUCKET}/${OBJECT}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-upsert': 'true' },
    body: JSON.stringify(notes),
  });
  if (!r.ok) throw new Error('storage_write');
}

async function requireUser(request, env) {
  const s = await parseSession(request, env);
  if (!s) return null;
  const info = await allowedInfo(env, s.email);
  return info.allowed ? s.email : null;
}

function authorOf(email) {
  if (email === 'rod0528zero@gmail.com') return '바다사자';
  if (email === 'moonrabbit1117@gmail.com') return '쮸쮸';
  return email.split('@')[0];
}

const RENAMED = { '아내': '쮸쮸', '남편': '바다사자' };
const pub = (n, email) => ({
  id: n.id, author: RENAMED[n.author] || n.author, text: n.text, created_at: n.created_at, mine: n.email === email,
});

export async function onRequestGet({ request, env }) {
  const email = await requireUser(request, env);
  if (!email) return json({ error: 'unauthorized' }, 401);
  try {
    const notes = await readNotes(env);
    return json({ ok: true, notes: notes.map((n) => pub(n, email)) });
  } catch { return json({ error: 'storage' }, 502); }
}

export async function onRequestPost({ request, env }) {
  const email = await requireUser(request, env);
  if (!email) return json({ error: 'unauthorized' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad' }, 400); }
  const text = String(body.text || '').trim().slice(0, 120);
  if (!text) return json({ error: 'empty' }, 400);
  try {
    const notes = await readNotes(env);
    const note = {
      id: crypto.randomUUID(), author: authorOf(email), email, text,
      created_at: new Date().toISOString(),
    };
    const next = [note, ...notes].slice(0, 200);
    await writeNotes(env, next);
    return json({ ok: true, notes: next.map((n) => pub(n, email)) });
  } catch { return json({ error: 'storage' }, 502); }
}

export async function onRequestDelete({ request, env }) {
  const email = await requireUser(request, env);
  if (!email) return json({ error: 'unauthorized' }, 401);
  const id = new URL(request.url).searchParams.get('id') || '';
  try {
    const notes = await readNotes(env);
    const next = notes.filter((n) => !(n.id === id && n.email === email));
    if (next.length === notes.length) return json({ error: 'not_found' }, 404);
    await writeNotes(env, next);
    return json({ ok: true, notes: next.map((n) => pub(n, email)) });
  } catch { return json({ error: 'storage' }, 502); }
}
