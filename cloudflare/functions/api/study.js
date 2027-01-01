import { json, sb, parseSession } from '../../lib/util.js';
import { fetchIssues, fetchComments, parseIssue, publicQuestion } from '../../lib/github-issues.js';

// 매일 3문제 학습 기록 API.
// 문제는 naute(경범) GitHub 저장소(env.GITHUB_REPO, 기본 naute0/study)의 이슈에서 가져옵니다.
// 여기서 문제를 생성하지 않습니다. 답안 기록은 세션 이메일 본인 것만 Supabase에 읽고 씁니다.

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

async function questions(env) {
  const [res, comments] = await Promise.all([fetchIssues(env), fetchComments(env)]);
  if (!res.ok) return res;
  const byIssue = comments.ok ? comments.byIssue : {};
  // 2026-11-16부터의 모든 문제를 불러옵니다.
  const questions = res.issues.map((i) => parseIssue(i, byIssue[i.number] || []))
    .filter((q) => q.date && q.date >= '2026-11-16')
    .sort((a, b) => a.date.localeCompare(b.date) || a.number - b.number);
  return { ok: true, repo: res.repo, questions };
}

export async function onRequestGet({ request, env }) {
  const s = await parseSession(request, env);
  if (!s) return json({ error: 'auth' }, 401);
  const url = new URL(request.url);
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // KST
  const date = DATE_RE.test(url.searchParams.get('date') || '') ? url.searchParams.get('date') : today;
  const month = MONTH_RE.test(url.searchParams.get('month') || '') ? url.searchParams.get('month') : date.slice(0, 7);
  const [answers, qs] = await Promise.all([myAnswers(env, s.email, month), questions(env)]);
  if (!answers) return json({ error: 'db' }, 502);
  if (!qs.ok) return json({ error: 'github_unavailable', status: qs.status, repo: qs.repo }, 502);
  const days = {};
  for (const a of answers) {
    const d = (days[a.question_date] ||= { answered: 0, correct: 0 });
    d.answered++; if (a.is_correct) d.correct++;
  }
  return json({
    ok: true, email: s.email, today, date, month, repo: qs.repo,
    questions: qs.questions.filter((q) => q.date === date).map(publicQuestion),
    answers, days,
    questionDates: [...new Set(qs.questions.map((q) => q.date).filter((d) => d.startsWith(month)))],
    // 날짜별 문제 수와 완료 수(제출 답안 댓글이 있거나 내가 답한 문제)
    dateInfo: Object.fromEntries(
      [...new Set(qs.questions.map((q) => q.date).filter((d) => d.startsWith(month)))].map((d) => {
        const dayQs = qs.questions.filter((q) => q.date === d);
        const mine = new Set(answers.filter((a) => a.question_date === d).map((a) => a.question_id));
        return [d, { total: dayQs.length, completed: dayQs.filter((q) => q.submitted || mine.has(q.id)).length }];
      }),
    ),
  });
}

const norm = (v) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

export async function onRequestPost({ request, env }) {
  const s = await parseSession(request, env);
  if (!s) return json({ error: 'auth' }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const qs = await questions(env);
  if (!qs.ok) return json({ error: 'github_unavailable', status: qs.status, repo: qs.repo }, 502);
  const q = qs.questions.find((x) => x.id === String(body.question_id || ''));
  if (!q) return json({ error: 'unknown_question' }, 400);
  const comment = body.comment == null ? undefined : String(body.comment).slice(0, 2000);

  if (body.answer == null) {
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
  if (!q.answer) return json({ error: 'no_answer_in_issue' }, 422);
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
  return json({ ok: true, isCorrect, correctAnswer: q.answer });
}
