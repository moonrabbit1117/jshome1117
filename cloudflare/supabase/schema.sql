-- Supabase 대시보드 > SQL Editor 에서 실행하세요. (여러 번 실행해도 안전합니다)
create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  name text not null,             -- 사용자 별명
  mac text,                       -- 입력받은 MAC 주소(웹에서는 직접 읽을 수 없어 기록으로 판정)
  status text not null default 'pending' check (status in ('pending','active','revoked')),
  enroll_code_hash text,          -- 등록 코드의 해시(코드 원문은 저장하지 않음)
  enroll_expires_at timestamptz,
  user_agent text,
  created_at timestamptz not null default now(),
  enrolled_at timestamptz
);

-- 장비 소유자 이메일. 버튼 로그인은 이 이메일로 세션을 발급합니다
alter table public.devices add column if not exists owner_email text;

-- 예전 초대 방식에서 쓰던 테이블입니다. 지금은 접속 판정에 쓰지 않습니다.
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
