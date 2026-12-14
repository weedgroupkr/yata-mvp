# YA TA 배포 점검

## 브라우저 계약 검사

테스트 전용 작업 디렉터리에서 실행합니다. 실제 회원·예약·결제에 접근하지 않습니다. 외부 API는 가상 응답으로 대체합니다. 테스트 환경변수는 빌드 전에 지정합니다.

```sh
export NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co
export NEXT_PUBLIC_SUPABASE_ANON_KEY=preview-build-placeholder
export NEXT_PUBLIC_KAKAO_JS_KEY=browser-test-placeholder
export YATA_TEST_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL"
npm ci
npm run check
npx playwright install --with-deps chromium
npm run test:browser
YATA_TEST_ACADEMY_MODE=ordinary npm run test:browser
```

기본 실행은 학원 연계, 두 번째 실행은 학원 미연계 교관입니다. 테스트용 빌드 결과는 운영에 배포하지 않습니다.

## 실제 연결 확인

- 기존 Supabase 프로젝트와 앱 스키마를 [DB 안내](supabase/README.md)에서 먼저 대조합니다. 과거 설치 파일은 실행하지 않습니다.
- Preview와 Production에 지정된 Supabase URL, 공개 키, 지도 JavaScript 키의 적용 범위를 각각 확인합니다. 비밀키와 서비스 역할 키는 클라이언트에 넣지 않습니다.
- 실제 공개 키와 URL을 환경변수로 제공하는 별도의 셸에서 `npm run check:catalog`를 실행합니다. HTTP HEAD 요청으로 교관·지역·시간 목록의 접근만 확인합니다. 응답 행 수와 회원별 권한, 쓰기 기능은 별도로 검증합니다.
- 미리보기와 운영 도메인의 지도 허용 설정 및 인증 복귀 주소를 구분합니다. 미리보기에서는 로그인 전 검색과 시작 장소 복원, 시간 마감, 권한별 화면을 점검합니다.
- 브라우저 시나리오와 실제 DB 검사를 구분합니다. `tests/database-*.sql`은 스키마가 일치하는 격리 환경에서 합성 데이터로 파일별 BEGIN부터 ROLLBACK까지 한 번에 실행합니다.
- 배포 전 대상 Git 커밋과 검사 결과, 이전 운영 배포 ID를 대조합니다. 배포 후 운영 도메인의 홈·지도·교관·로그인과 공개 데이터 접근을 재확인합니다.
