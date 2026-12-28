-- Supabase 대시보드 > SQL Editor 에서 실행하세요. (여러 번 실행해도 안전합니다)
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

-- 장비 소유자(초대된 Google 이메일). 지정하면 그 계정으로 로그인한 경우에만 등록/접속 가능
alter table public.devices add column if not exists owner_email text;

-- 초대된 사용자 목록. Google 로그인 이메일이 여기에 invited/active로 있거나
-- 관리자(ADMIN_EMAILS)인 경우에만 접속을 허용합니다.
create table if not exists public.allowed_users (
  email text primary key,
  role text not null default 'member' check (role in ('admin','member')),
  status text not null default 'invited' check (status in ('invited','active','revoked')),
  invited_by text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

-- RLS를 켜고 정책을 만들지 않으면 anon/로그인 사용자는 이 테이블을 읽거나 쓸 수 없습니다.
-- Cloudflare Functions만 service_role 키로 접근합니다(service_role은 RLS를 우회).
alter table public.devices enable row level security;
alter table public.allowed_users enable row level security;

-- Cloudflare Functions(service_role)가 Data API로 접근할 수 있게 권한 부여
grant select, insert, update, delete on public.devices to service_role;
grant select, insert, update, delete on public.allowed_users to service_role;

-- 매일 3문제 학습 기록. 답안은 로그인 사용자 본인 것만 API에서 읽고 씁니다.
create table if not exists public.study_answers (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  question_id text not null,
  question_date date not null,
  answer text not null,
  is_correct boolean not null,
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_email, question_id)
);
create index if not exists study_answers_user_date_idx
  on public.study_answers (user_email, question_date);

alter table public.study_answers enable row level security;
grant select, insert, update, delete on public.study_answers to service_role;
