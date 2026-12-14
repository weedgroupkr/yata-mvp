# YA TA 운영형 MVP v1.0

운전연수 학습자와 교관을 연결하고, 예약부터 수업 기록·후기까지 관리하는 Next.js + Supabase 웹앱입니다.

## 실제 동작 범위

- 학습자/교관 이메일 회원가입·로그인
- 교관 프로필 등록 및 관리자 승인/반려
- 승인된 교관 검색·상세 조회
- 중복 시간 방지 예약 요청
- 교관의 예약 확정·거절·수업 완료
- 학습자의 예약 취소
- 교관 Logbook 작성 및 학습자 조회
- 완료 수업에 대한 1회 후기·평점 등록
- 실데이터 기반 관리자 통계와 교관 심사
- Supabase RLS 및 역할 상승 방지

결제는 PG 계약 전 단계이므로 앱 밖에서 처리하며, 화면의 금액은 예약 거래액으로만 집계합니다.

## 개발과 점검

CI는 Node.js 22와 `npm ci`를 사용합니다. Next.js 16과 React 19로 빌드하며 기존 앱과 동일한 Webpack 경로를 개발 및 배포에 사용합니다.

1. 기존 스키마가 갖춰진 테스트 프로젝트를 준비하고 [데이터베이스 안내](supabase/README.md)를 확인합니다. 저장소의 마이그레이션만으로 빈 DB를 복원할 수 없습니다. `MVP_SETUP.sql`은 실행이 차단된 과거 참고 자료입니다.
2. `.env.example`을 `.env.local`로 복사하고 Supabase 프로젝트 URL, 공개 클라이언트 키, 카카오 지도 JavaScript 키를 넣습니다. 서버 전용 키를 브라우저 환경변수에 넣지 마세요.
3. `npm ci` 후 `npm run dev`로 개발 서버를 시작합니다. 타입 검사와 단위 테스트 및 빌드는 `npm run check`로 실행합니다.
4. 격리된 브라우저 검사는 [배포 점검](DEPLOY_TEST.md)을 따릅니다. 공개 데이터 연결만 확인하려면 환경변수를 주입한 셸에서 `npm run check:catalog`를 실행합니다. 이 검사는 응답 본문을 읽지 않습니다.

## 관리자 확인

관리자 판정은 운영 DB의 `is_admin()`과 관리자 등록 내역을 기준으로 합니다. 프로필의 역할을 직접 바꾸는 방법은 사용하지 않습니다. 관리자 계정으로 `/admin/instructors`에서 교관 상태를 검토합니다.

## 배포

Vercel에 저장소를 연결하고 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_KAKAO_JS_KEY`를 Preview와 Production 환경 변수로 등록합니다. Supabase Authentication의 Site URL과 Redirect URLs에도 실제 Vercel 도메인을 추가합니다.

운영 전 반드시 사업자 정보가 반영된 이용약관·개인정보처리방침, 교관 검증 기준, 보험 확인 절차, 취소·환불 정책과 PG 결제를 별도로 확정하세요.

