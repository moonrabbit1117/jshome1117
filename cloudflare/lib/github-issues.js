// naute(경범) GitHub 저장소의 이슈를 문제로 가져옵니다.
// 토큰은 Cloudflare Secret(GITHUB_TOKEN)에만 두고 브라우저로 보내지 않습니다.

export const DEFAULT_REPO = 'naute0/study';

export async function fetchIssues(env) {
  const repo = env.GITHUB_REPO || DEFAULT_REPO;
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'jshome1117-study' };
  if (env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + env.GITHUB_TOKEN;
  // 닫힌(close) 이슈는 가져오지 않습니다. 문제가 매일 쌓이므로 한 페이지(100개)만으로는 옛 날짜가 빠집니다.
  // 마지막 페이지까지 모두 가져옵니다(최대 10페이지=1000개).
  const issues = [];
  for (let page = 1; page <= 10; page++) {
    const r = await fetch(`https://api.github.com/repos/${repo}/issues?state=open&per_page=100&page=${page}`, {
      headers, cf: { cacheTtl: 60, cacheEverything: true },
    });
    if (!r.ok) return { ok: false, status: r.status, repo };
    const list = await r.json();
    issues.push(...list.filter((i) => !i.pull_request));
    if (list.length < 100) break;
  }
  return { ok: true, repo, issues };
}

// 이슈 댓글을 모두 가져와 이슈 번호별로 묶습니다.
// 첫 번째 댓글 = 제출한 답안, 두 번째 댓글 = 실제 답안지입니다.
export async function fetchComments(env) {
  const repo = env.GITHUB_REPO || DEFAULT_REPO;
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'jshome1117-study' };
  if (env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + env.GITHUB_TOKEN;
  const byIssue = {};
  for (let page = 1; page <= 10; page++) {
    const r = await fetch(`https://api.github.com/repos/${repo}/issues/comments?per_page=100&page=${page}`, {
      headers, cf: { cacheTtl: 60, cacheEverything: true },
    });
    if (!r.ok) return { ok: false, status: r.status, byIssue };
    const list = await r.json();
    for (const c of list) {
      const num = Number(String(c.issue_url || '').split('/').pop());
      if (!num) continue;
      (byIssue[num] ||= []).push(c);
    }
    if (list.length < 100) break;
  }
  for (const list of Object.values(byIssue)) {
    list.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  }
  return { ok: true, byIssue };
}

// 답안지(두 번째 댓글)에서 정답을 뽑습니다.
// '정답: ② …' 줄이 있으면 그 값을, 없으면 첫 줄이 짧을 때 그 줄을 정답으로 봅니다.
export function answerFromComment(body) {
  const lines = String(body || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^(?:[-*]\s*)?(?:\*\*)?정답(?:\*\*)?\s*[:：]\s*(.+)$/);
    if (m) return clean(m[1]);
  }
  const first = lines[0] ? clean(lines[0].replace(/^#{1,6}\s+/, '')) : '';
  return first.length <= 40 ? first : '';
}

const CIRCLES = '①②③④⑤';
const clean = (s) => String(s ?? '').replace(/\*\*/g, '').trim();

// 이슈 제목의 [YYYY-MM-DD]를 우선하고, 없으면 생성 시각(KST) 날짜를 씁니다.
export function issueDate(issue) {
  const m = String(issue.title || '').match(/\d{4}-\d{2}-\d{2}/);
  if (m) return m[0];
  const t = Date.parse(issue.created_at || '');
  return Number.isNaN(t) ? '' : new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
}

// 이슈 본문에서 선택지와 정답 줄을 분리합니다.
// 지원 형식 예:
//   문제 본문…
//   ① … ② … (또는 1. … / 1) … / - [ ] …)
//   정답: ④ 기능적 응집도   (또는 정답: ARP)
export function parseIssue(issue, comments = []) {
  const lines = String(issue.body || '').split(/\r?\n/);
  const options = [];
  const text = [];
  let answer = '';
  let inExplanation = false;
  let inHiddenSection = false;
  for (const raw of lines) {
    const line = raw.trim();
    const ans = line.match(/^(?:[-*]\s*)?(?:\*\*)?정답(?:\*\*)?\s*[:：]\s*(.+)$/);
    if (ans) { answer = clean(ans[1]); inExplanation = true; continue; }
    if (/^(?:#{1,6}\s*)?(?:해설|풀이|설명)\s*[:：]?\s*$/.test(line)) { inExplanation = true; continue; }
    if (inExplanation) continue;
    // 문제 유형·출제일·과목·챕터·참고 출처·git URL은 화면에 보이지 않게 제외합니다.
    // '## 참고 출처'처럼 제목으로 쓴 경우 그 아래 내용까지 숨깁니다.
    const hiddenHeading = line.match(/^#{1,6}\s*(?:\*\*)?(?:문제\s*유형|유형|출제\s*영역|출제일|과목|챕터|참고\s*출처|출처|참고)(?:\*\*)?\s*(?:[:：].*)?$/);
    if (hiddenHeading) { inHiddenSection = true; continue; }
    if (/^#{1,6}\s/.test(line)) inHiddenSection = false;
    if (inHiddenSection) continue;
    if (/^(?:[-*]\s*)?(?:\*\*)?(?:문제\s*유형|유형|출제\s*영역|출제일|과목|챕터|참고\s*출처|출처|참고)(?:\*\*)?\s*[:：]/.test(line)) continue;
    if (/github\.com\//.test(line)) continue;
    const opt = line.match(/^(?:[-*]\s*(?:\[[ xX]\]\s*)?)?([①②③④⑤]|\d+\s*[.)])\s*(.+)$/);
    // '① ~ ④ 중 하나를 선택하시오.' 같은 안내 문구는 선택지가 아닙니다.
    if (opt && /중\s*하나를?\s*(선택|고르)|선택하시오|고르시오/.test(opt[2])) continue;
    if (opt && options.length < 5) { options.push(clean(opt[2])); continue; }
    // '## 문제', '## 답안작성'은 ##를 떼고 글자만 보이게 합니다.
    text.push(raw.replace(/^\s*#{1,6}\s+/, ''));
  }
  // 정답이 번호/원문자면 선택지 문구로 바꿉니다.
  const circ = CIRCLES.indexOf(answer[0]);
  if (circ >= 0 && options[circ]) answer = options[circ];
  else {
    const num = answer.match(/^(\d+)\s*[.)]?\s*(.*)$/);
    if (num && options[Number(num[1]) - 1] && (!num[2] || clean(num[2]) === options[Number(num[1]) - 1])) {
      answer = options[Number(num[1]) - 1];
    }
  }
  // 본문에 정답이 없으면 두 번째 댓글(답안지)에서 가져옵니다.
  if (!answer && comments[1]) {
    answer = answerFromComment(comments[1].body);
    const c2 = CIRCLES.indexOf(answer[0]);
    if (c2 >= 0 && options[c2]) answer = options[c2];
    else {
      const n2 = answer.match(/^(\d+)\s*[.)]?\s*(.*)$/);
      if (n2 && options[Number(n2[1]) - 1] && (!n2[2] || clean(n2[2]) === options[Number(n2[1]) - 1])) {
        answer = options[Number(n2[1]) - 1];
      }
    }
  }
  const question = text.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return {
    id: `gh-${issue.number}`,
    number: issue.number,
    date: issueDate(issue),
    title: clean(String(issue.title || '').replace(/^\[?\d{4}-\d{2}-\d{2}\]?\s*/, '')) || `문제 #${issue.number}`,
    type: options.length >= 2 ? 'mcq' : 'subjective',
    question: question || clean(issue.title),
    options,
    answer,
    url: issue.html_url,
    submitted: !!comments[0], // 첫 번째 댓글(제출한 답안)이 있으면 풀어 완료한 문제
    submittedAnswer: comments[0]?.body || '',
    answerSheet: comments[1]?.body || '',
  };
}

// 제목(과목·챕터 포함), 이슈 번호, git URL, 출제일은 클라이언트로 보내지 않습니다.
// 이미 푼 문제만 제출한 답안(첫 댓글)과 답안지(두 번째 댓글)를 함께 보여줍니다.
export const publicQuestion = (q) => ({
  id: q.id, type: q.type, question: q.question, options: q.options, hasAnswer: !!q.answer,
  submitted: q.submitted,
  ...(q.submitted ? { submittedAnswer: q.submittedAnswer, answerSheet: q.answerSheet } : {}),
});
