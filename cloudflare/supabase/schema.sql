-- Supabase 대시보드 > SQL Editor 에서 실행하세요.
create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mac text,                       -- 관리용 메모(웹에서는 검증할 수 없는 값)
  status text not null default 'pending' check (status in ('pending','active','revoked')),
  enroll_code_hash text,          -- 등록 코드의 해시(코드 원문은 저장하지 않음)
  enroll_expires_at timestamptz,
  user_agent text,
  created_at timestamptz not null default now(),
  enrolled_at timestamptz
);

-- RLS를 켜고 정책을 만들지 않으면 anon/로그인 사용자는 이 테이블을 읽거나 쓸 수 없습니다.
-- Cloudflare Functions만 service_role 키로 접근합니다(service_role은 RLS를 우회).
alter table public.devices enable row level security;
