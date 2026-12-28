import { json, sb, allowedSession } from '../../lib/util.js';
import { STUDY_QUESTIONS, findQuestion, publicQuestion } from '../../lib/study-questions.js';

// 매일 3문제 학습 기록 API.
// 미들웨어가 초대 계정+등록 장비를 이미 강제하고, 여기서도 세션을 다시 확인합니다.
// 답안 기록은 세션 이메일 본인 것만 읽고 씁니다. 정답은 서버에서만 채점합니다.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

async function myAnswers(env, email, month) {
  const r = await sb(env, `study_answers?user_email=eq.${encodeURIComponent(email)}&question_date=gte.${month}-01&question_date=lt.${nextMonth(month)}-01&select=question_id,question_date,answer,is_correct,comment,updated_at&order=question_date.asc`);
  if (!r.ok) return null;
  return r.json();
}

function nextMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

export async function onRequestGet({ request, env }) {
  const s = await allowedSession(request, env);
  if (!s) return json({ error: 'auth' }, 401);
  const url = new URL(request.url);
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // KST
  const date = DATE_RE.test(url.searchParams.get('date') || '') ? url.searchParams.get('date') : today;
  const month = MONTH_RE.test(url.searchParams.get('month') || '') ? url.searchParams.get('month') : date.slice(0, 7);
  const answers = await myAnswers(env, s.email, month);
  if (!answers) return json({ error: 'db' }, 502);
  const days = {};
  for (const a of answers) {
    const d = (days[a.question_date] ||= { answered: 0, correct: 0 });
    d.answered++; if (a.is_correct) d.correct++;
  }
  return json({
    ok: true, email: s.email, today, date, month,
    questions: (STUDY_QUESTIONS[date] || []).map(publicQuestion),
    answers, days,
    questionDates: Object.keys(STUDY_QUESTIONS).filter((d) => d.startsWith(month)),
  });
}

const norm = (v) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

export async function onRequestPost({ request, env }) {
  const s = await allowedSession(request, env);
  if (!s) return json({ error: 'auth' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const q = findQuestion(String(body.question_id || ''));
  if (!q) return json({ error: 'unknown_question' }, 400);
  const comment = body.comment == null ? undefined : String(body.comment).slice(0, 2000);

  if (body.answer == null) {
    // 코멘트만 저장: 본인 답안 행만 수정
    if (comment === undefined) return json({ error: 'bad_request' }, 400);
    const r = await sb(env, `study_answers?user_email=eq.${encodeURIComponent(s.email)}&question_id=eq.${encodeURIComponent(q.id)}`, {
      method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ comment, updated_at: new Date().toISOString() }),
    });
    if (!r.ok) return json({ error: 'db' }, 502);
    const rows = await r.json();
    if (!rows.length) return json({ error: 'no_answer_yet' }, 400);
    return json({ ok: true, comment });
  }

  const answer = String(body.answer).trim().slice(0, 500);
  if (!answer) return json({ error: 'empty_answer' }, 400);
  const isCorrect = norm(answer) === norm(q.answer);
  const fields = {
    user_email: s.email, question_id: q.id, question_date: q.date,
    answer, is_correct: isCorrect, updated_at: new Date().toISOString(),
    ...(comment !== undefined ? { comment } : {}),
  };
  const r = await sb(env, 'study_answers?on_conflict=user_email,question_id', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(fields),
  });
  if (!r.ok) return json({ error: 'db' }, 502);
  // 채점 후에만 정답을 알려줍니다.
  return json({ ok: true, isCorrect, correctAnswer: q.answer });
}
