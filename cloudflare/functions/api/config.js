import { json } from '../../lib/util.js';

// 브라우저가 Google 로그인 주소로 이동할 때 필요한 공개 값만 내려줍니다.
export function onRequestGet({ env }) {
  return json({ supabaseUrl: env.SUPABASE_URL, supabaseAnonKey: env.SUPABASE_ANON_KEY });
}
