# jshome1117 / cloudflare

대문페이지 + 학습 기록(GitHub 이슈) + **등록한 장비로만 접속**. Cloudflare Pages(Functions) + Supabase.

## 어떻게 동작하나
1. 모든 페이지·API는 `functions/_middleware.js`가 먼저 검사합니다. 장비 쿠키(`dev`)가 없거나 위조됐거나 Supabase에서 해제된 장비면 `/gate.html`로 보냅니다.
2. 관리자(허용 이메일)가 `/gate.html`에서 Supabase 계정으로 로그인 → 장비 이름과 MAC 주소를 적고 **일회용 등록 코드(15분)**를 발급합니다.
3. 등록할 장비에서 `/gate.html`을 열어 코드를 입력하면 그 장비가 '등록됨'이 되고 장비 쿠키(1년)를 받습니다.
4. 관리자 화면에서 **해제**하면 그 장비는 최대 30초 안에 접속이 막힙니다.

> MAC 주소는 인터넷으로 접속하는 웹사이트가 알 수 없는 값이라 접속 판정에는 쓰지 않고, 장비 목록에 남기는 **관리용 기록**으로만 저장합니다. 실제 판정은 장비에 심은 서명된 쿠키로 합니다. (브라우저 쿠키를 지우거나 다른 브라우저를 쓰면 그 장비도 새로 등록해야 합니다.)

## 설치 순서
### 1) Supabase
1. 새 프로젝트 생성 → **SQL Editor**에서 `supabase/schema.sql` 실행
2. **Authentication > Users**에서 관리자 계정(이메일/비밀번호) 추가
3. **Authentication > Sign In / Providers**에서 *Allow new users to sign up*(회원가입 허용)을 **끄기**
4. **Project Settings > API**에서 `Project URL`, `anon(publishable) key`, `service_role(secret) key` 확인

### 2) Cloudflare Pages
1. Workers & Pages > Create > Pages 에서 프로젝트 생성 (이 폴더를 GitHub에 올려 연결하거나, `npm run deploy`로 직접 업로드)
   - 빌드 명령 없음, 출력 디렉터리 `public`
2. Settings > Variables and Secrets 에 아래 값 등록 (비밀값은 *Secret*으로)

| 이름 | 값 |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | anon(publishable) key |
| `SUPABASE_SERVICE_KEY` | service_role(secret) key — **Secret** |
| `DEVICE_SECRET` | 32자 이상 무작위 문자열 — **Secret** (바꾸면 모든 장비 재등록 필요) |
| `ADMIN_EMAILS` | 관리자 이메일, 쉼표로 구분 |
| `GITHUB_REPO` | `naute0/study` |
| `GITHUB_TOKEN` | Issues 읽기 전용 토큰 — **Secret** |

3. 배포 후 `https://(프로젝트).pages.dev/gate.html` 에서 관리자 로그인 → 이 장비부터 코드 발급·등록

### 로컬 실행
`.dev.vars.example`을 `.dev.vars`로 복사해 값을 채우고 `npm run dev`. 흐름 점검 테스트는 `npm test`(Supabase·GitHub는 모의).

## 권장 보안 설정
- Cloudflare 대시보드 > Security > WAF > Rate limiting: `/api/enroll`, `/api/admin/login` 에 분당 횟수 제한
- 토큰·키는 파일이 아니라 Cloudflare Secret에만 넣고, GitHub에 올리지 않기
