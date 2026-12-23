# jshome1117 / cloudflare

대문페이지 + 학습 기록(GitHub 이슈). 접속은 **초대된 Google 계정**과 **등록된 장비**를 모두 요구합니다.
Cloudflare Pages(Functions) + Supabase.

## 어떻게 동작하나
1. 첫 화면 `/gate.html`에서 Google 계정으로 로그인합니다(Supabase Auth Google 제공자).
   초대받지 않은 계정은 회원가입이 꺼져 있어 가입 자체가 막히고, 서버도 초대 목록(`allowed_users`)에
   없으면 세션을 발급하지 않습니다.
2. 관리자(`ADMIN_EMAILS`)는 별도 어드민 페이지 `/admin.html`에서 초대할 이메일을 입력합니다.
   서버가 Supabase Auth 초대 API를 호출해 **실제 초대 메일**을 보내고, 성공했을 때만
   "발송했습니다"라고 표시합니다. 초대받은 사람은 메일 링크를 열거나 같은 Google 이메일로 로그인하면 됩니다.
3. 장비는 어드민 페이지에서 이름·MAC 주소(기록용)·소유자 이메일을 적어 **일회용 등록 코드(15분)**를 발급받고,
   소유자 계정으로 로그인한 장비에서 코드를 입력하면 장비 쿠키(1년)를 받습니다.
4. 본문 페이지·API는 미들웨어가 세션(초대 여부 포함)과 장비 쿠키를 모두 검사합니다.
   어드민 페이지·API는 장비 없이도 열리지만 관리자 Google 세션이 필요합니다.
5. 어드민에서 초대나 장비를 **해제**하면 최대 30초 안에 접속이 막힙니다.

> MAC 주소는 인터넷으로 접속하는 웹사이트가 알 수 없는 값이라 접속 판정에는 쓰지 않고, 장비 목록에 남기는
> **관리용 기록**으로만 저장합니다. 실제 판정은 장비에 심은 서명된 쿠키로 합니다.
> (브라우저 쿠키를 지우거나 다른 브라우저를 쓰면 그 장비도 새로 등록해야 합니다.)

## 설치 순서
### 1) Supabase
1. 프로젝트 생성 → **SQL Editor**에서 `supabase/schema.sql` 실행 (이미 실행한 프로젝트도 다시 실행하면
   `allowed_users` 테이블과 `devices.owner_email` 열이 추가됩니다)
2. **Authentication > Sign In / Providers**에서 *Allow new users to sign up*(회원가입 허용)을 **끄기**
3. **관리자 부트스트랩**: 회원가입이 꺼져 있으면 관리자도 처음 Google 로그인을 할 수 없습니다.
   먼저 **Authentication > Users > Add user**에서 관리자 이메일로 사용자를 만들고 자동 확인(auto-confirm)을 켜세요.
   그 뒤 같은 Google 계정으로 로그인하면 됩니다.
4. **Project Settings > API**에서 `Project URL`, `anon(publishable) key`, `service_role(secret) key` 확인

### 2) Google 로그인 (Google Cloud + Supabase)
1. Google Cloud 콘솔에서 OAuth 클라이언트(**웹 애플리케이션**)를 만듭니다.
   - 승인된 리디렉션 URI: `https://olijsogebcrzrwgqjeuh.supabase.co/auth/v1/callback`
     (Supabase 프로젝트 ref가 다르면 그 ref로 바꾸세요. Supabase의 Google 제공자 화면에도 표시됩니다)
   - 승인된 JavaScript 원본: 배포 주소(예: `https://jshome1117.pages.dev`)
2. Supabase **Authentication > Sign In / Providers > Google**을 켜고 클라이언트 ID/시크릿을 넣습니다.
3. Supabase **Authentication > URL Configuration**에서
   - Site URL: 배포 주소
   - Redirect URLs: `https://(배포주소)/gate.html`, `https://(배포주소)/auth/callback.html`

### 3) 초대 메일 발송 (커스텀 SMTP 필수)
Supabase 기본 메일은 프로젝트 조직 팀원 주소로만, 시간당 2통까지만 보낼 수 있어
일반 Google 주소 초대에는 쓸 수 없습니다. 이 상태에서는 어드민 페이지가 발송 실패를 그대로 표시합니다.

1. 도메인(예: `jshome1117.com`) DNS가 활성화된 뒤, Resend 같은 메일 서비스에서 도메인을 인증합니다
   (SPF/DKIM 레코드를 Cloudflare DNS에 추가).
2. Supabase **Authentication > Emails > SMTP Settings**에서 커스텀 SMTP를 켜고
   호스트·포트·사용자 이름·비밀번호와 발신 주소(예: `invite@jshome1117.com`)를 넣습니다.
3. 필요하면 **Authentication > Rate Limits**에서 시간당 메일 한도를 올립니다.
- SMTP 비밀번호 등 비밀값은 저장소에 넣지 마세요.

### 4) Cloudflare Pages
1. Workers & Pages > Create > Pages 에서 프로젝트 생성 (이 폴더를 GitHub에 올려 연결하거나, `npm run deploy`로 직접 업로드)
   - 빌드 명령 없음, 출력 디렉터리 `public`
2. Settings > Variables and Secrets 에 아래 값 등록 (비밀값은 *Secret*으로)

| 이름 | 값 |
|---|---|
| `SUPABASE_URL` | Project URL (예: `https://olijsogebcrzrwgqjeuh.supabase.co`) |
| `SUPABASE_ANON_KEY` | anon(publishable) key |
| `SUPABASE_SERVICE_KEY` | service_role(secret) key — **Secret** |
| `DEVICE_SECRET` | 32자 이상 무작위 문자열 — **Secret** (바꾸면 모든 장비·세션 재등록 필요) |
| `ADMIN_EMAILS` | 관리자 Google 이메일, 쉼표로 구분 |
| `GITHUB_REPO` | `naute0/study` |
| `GITHUB_TOKEN` | Issues 읽기 전용 토큰 — **Secret** |

3. 배포 후 `https://(프로젝트).pages.dev/admin.html` 에서 관리자 Google 로그인 →
   초대 메일 발송과 장비 등록 코드를 발급해 이 장비부터 등록합니다.

### 로컬 실행
`.dev.vars.example`을 `.dev.vars`로 복사해 값을 채우고 `npm run dev`. 흐름 점검 테스트는 `npm test`(Supabase·GitHub는 모의).

## 권장 보안 설정
- Cloudflare 대시보드 > Security > WAF > Rate limiting: `/api/enroll`, `/api/session`, `/api/admin/invite` 에 분당 횟수 제한
- 토큰·키는 파일이 아니라 Cloudflare Secret에만 넣고, GitHub에 올리지 않기
