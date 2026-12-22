import { json } from '../../lib/util.js';

// GitHub 이슈를 서버에서 가져옵니다. 토큰은 Cloudflare 비밀값이라 브라우저로 나가지 않습니다.
export async function onRequestGet({ env }) {
  const repo = env.GITHUB_REPO || 'naute0/study';
  const headers = { Accept: 'application/vnd.github.html+json', 'User-Agent': 'study-page' }; // body_html: GitHub가 변환한 본문
  if (env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + env.GITHUB_TOKEN;
  const r = await fetch(`https://api.github.com/repos/${repo}/issues?state=all&per_page=30`, { headers, cf: { cacheTtl: 60, cacheEverything: true } });
  if (!r.ok) return json({ error: 'upstream', status: r.status }, 502);
  return new Response(await r.text(), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
