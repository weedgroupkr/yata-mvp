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

Windows PowerShell에서는 아래처럼 테스트 전용 셸을 사용할 수 있습니다.

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY = 'preview-build-placeholder'
$env:NEXT_PUBLIC_KAKAO_JS_KEY = 'browser-test-placeholder'
$env:YATA_TEST_SUPABASE_URL = $env:NEXT_PUBLIC_SUPABASE_URL
npm ci
npm run check
npx playwright install chromium
$env:YATA_TEST_ACADEMY_MODE = 'partner'
npm run test:browser
$env:YATA_TEST_ACADEMY_MODE = 'ordinary'
npm run test:browser
```

브라우저가 이미 설치되어 있다면 `npx playwright install chromium` 대신 `YATA_CHROMIUM_PATH`에 해당 실행 파일의 절대 경로를 지정할 수 있습니다. 스크린샷은 `test-results/`에 생성됩니다.

## 실제 연결 확인

- 기존 Supabase 프로젝트와 앱 스키마를 [DB 안내](supabase/README.md)에서 먼저 대조합니다. 과거 설치 파일은 실행하지 않습니다.
- Preview와 Production에 지정된 Supabase URL, 공개 키, 지도 JavaScript 키의 적용 범위를 각각 확인합니다. 비밀키와 서비스 역할 키는 클라이언트에 넣지 않습니다.
- 실제 공개 키와 URL을 환경변수로 제공하는 별도의 셸에서 `npm run check:catalog`를 실행합니다. HTTP HEAD로 공개 교관, 활동지역, 수강생이 실제로 보는 `bookable_lesson_times`의 응답 상태를 확인합니다. 응답 본문이 없는 404도 실패로 처리합니다. 공개용 키만 사용합니다.
- Vercel Preview에서 기존 YATA 프로젝트 식별값과 일치하면 빌드 시작 시 위 검사를 실행합니다. 로컬 및 운영 빌드에서는 실행하지 않습니다. 빌드 로그의 `[catalog]`에서 `EMPTY`는 공개 행 0건, `PRESENT`는 1건 이상, `UNKNOWN`은 헤더만으로 판정할 수 없음을 뜻합니다. 접근 가능 여부와 실제 등록 건수는 다를 수 있습니다. 네트워크 실패도 미리보기 생성을 막지 않으므로 배포 전 확인합니다. 키·주소·응답 본문·실제 건수는 로그에 쓰지 않습니다.
- 지역 검색에서 결과가 없을 때 알림 신청 후 같은 탭에서 로그인합니다. 시·도, 시·군·구와 지원하는 연수 목적만 복원되고 상세 주소는 신청 양식에 들어가지 않아야 합니다. 사용자가 동의하기 전에는 신청되지 않습니다. 임시 검색 조건은 30분 후 만료되며 다른 탭에서는 다시 입력해야 할 수 있습니다.
- 일정만 조회되지 않는 경우 지도와 상세에서 요금과 프로필은 표시하고 예약 요청은 차단하는지 확인합니다. 학원 센터에서는 정비, 전화·방문 수업과 이동 여유시간을 대조합니다. 주간 화면에 없는 일정과 동시 접수 여부는 저장할 때 DB에서 최종 확인합니다.
- 미리보기와 운영 도메인의 지도 허용 설정 및 인증 복귀 주소를 구분합니다. 미리보기에서는 로그인 전 검색과 시작 장소 복원, 시간 마감, 권한별 화면을 점검합니다.
- 브라우저 시나리오와 실제 DB 검사를 구분합니다. `tests/database-*.sql`은 스키마가 일치하는 격리 환경에서 합성 데이터로 파일별 BEGIN부터 ROLLBACK까지 한 번에 실행합니다.
- 배포 전 대상 Git 커밋과 검사 결과, 이전 운영 배포 ID를 대조합니다. 배포 후 운영 도메인의 홈·지도·교관·로그인과 공개 데이터 접근을 재확인합니다.
