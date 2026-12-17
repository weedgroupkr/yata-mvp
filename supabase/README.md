# Current database and launch hardening

The live database and the historical `MVP_SETUP.sql` have diverged. The historical installer is retained as reference and deliberately raises an error: executing it would replace current policies/functions with an older authorization model. Do not remove the guard or use that file to reset a database.

`migrations/20260922061105_launch_hardening.sql` targets the existing September 2026 schema. It was applied to the connected YA TA database on 2026-09-22 after a transaction/rollback regression test, and tested again after application. It does **not** bootstrap an empty project. Earlier production migrations are not all present in this repository; export and reconcile the complete schema before creating staging or a new installation.

Changes:

- Limit profile updates to display name, phone, avatar and home area; user roles cannot be edited through the client table API.
- Keep insurance verification under administrator control. Changes to credentials, vehicle or safety equipment withdraw publication/verification until reviewed.
- Use the existing private credential RPCs for instructor profile editing.
- Register the instructor and update a learner's role in the same transaction; the obsolete `become_instructor` call is no longer used.
- Require the advertised 120-minute duration, a positive server-side price, valid date/time and a future start in Asia/Seoul. Reject midnight-crossing lessons and compare full timestamps for booking overlaps.
- Revoke public execution of the signup trigger and unnecessary table-level truncate/reference/trigger privileges.

## Regression suite

`tests/database-launch.sql` creates synthetic users and bookings. The file includes BEGIN and ROLLBACK. Execute it as a single SQL batch. It must never be executed as a committed migration or against a database client that splits statements into independent transactions.

```sql
-- Execute the complete tests/database-launch.sql in one batch.
-- Its BEGIN and ROLLBACK must remain in place.
```

The original verification also executed the migration DDL inside the same rollback transaction before applying it. Authorization is checked as `authenticated`, using synthetic JWT subjects. Tests cover allowed profile edits, rejected role edits, unauthorized administrator/credential access, past time, invalid duration, midnight crossing, exact and overlapping bookings, learner overlap, server pricing and self-verification attempts.

Intentional security-definer RPCs remain callable by authenticated users and must continue checking ownership/admin capability internally. Private credential/admin tables intentionally have no client RLS policies. Neither warning is a reason to grant blanket access. Leaked-password protection remains an Auth configuration follow-up.

## Scheduled lesson completion (2026-09-27)

`migrations/20260927001121_prevent_early_booking_completion.sql` updates the existing instructor transition RPC. A confirmed booking can only become completed at or after its scheduled end (`lesson_date + start_time + duration_minutes`, Asia/Seoul). Before then it stays confirmed, so the existing instructor and learner overlap checks keep blocking conflicting bookings. Ownership, row locking, valid transitions, cancellation and duplicate-click handling remain enforced. No booking rows are changed by the migration.

`tests/database-booking-completion.sql` must also run as one complete BEGIN/ROLLBACK batch. It checks missing authentication, ownership, future and in-progress completion rejection, both overlap checks after rejection, post-end completion, duplicate clicks, prohibited backwards transitions, cancellation and rebooking. It uses a non-Korean session timezone to check the explicit Seoul conversion. All users and bookings are synthetic and rolled back.

The dashboard disables completion until the scheduled end and refreshes its clock while open. The database remains authoritative if the browser clock is wrong or an RPC is called directly. `npm run check` covers the date helper's exact end boundary, timezone boundary and invalid schedules in addition to the existing checks.

## 운영 DB 구조 조회와 CI 검증

운영 DB 상태를 확인할 때는 [읽기 전용 점검 SQL](checks/yata-readonly.sql) 한 문장만 사용합니다. Supabase의 대상 프로젝트가 YATA인지 확인한 후 SQL Editor에서 실행하세요. 이 쿼리는 PostgreSQL 시스템 카탈로그만 조회합니다. 회원, 예약, 이메일, 연락처, 함수 본문을 출력하지 않습니다.

| 결과 | 해석 |
| --- | --- |
| MISSING | 기대하는 테이블, 열, 함수, 트리거 또는 역할을 찾을 수 없습니다. 프로젝트와 마이그레이션 이력을 먼저 확인합니다. |
| REVIEW | 역할별 권한, RLS 플래그, 트리거 연결, 권한 위임 함수의 검색 경로 또는 인덱스에 검토할 항목이 있습니다. |
| OK | 해당 항목의 구조 검사를 통과했습니다. 개별 사용자의 실제 접근 범위와는 별도입니다. |

PostgreSQL 15 이상에서 실행합니다. 기준 목록의 테이블이 사라져도 누락으로 표시하며, `public`과 `yata_private`에 추가된 테이블도 RLS 및 외래 키 검사에 포함합니다.

- `foreign_key_index`는 일반 인덱스의 선두 키와 외래 키가 일치하는지 확인합니다. `INCLUDE`로만 추가된 열은 선두 키로 세지 않습니다.
- `foreign_key_partial_index`는 조건이 붙은 부분 인덱스만 일치하는 경우입니다. 조건을 만족하지 않는 행도 자주 조회하는지 살펴보세요.
- `duplicate_index`는 같은 테이블에서 키와 정렬, 유일성, 식과 조건 등이 일치하는 인덱스 쌍입니다. 제약 조건 의존성이나 실제 사용량은 검사하지 않습니다.
- `definer_path`는 `public`의 권한 위임 함수에 대해 검색 경로 미설정, 빈 경로 고정, 다른 경로 고정을 구분합니다. `extra_anon_definer`는 기준 목록 밖에서 비로그인 사용자가 실행할 수 있는 권한 위임 함수입니다. 필요한 공개 범위를 확인합니다.

RLS 활성화만으로 정책 내용이나 행별 접근이 검증되지는 않습니다. RPC는 이름과 실행 권한을 확인하며 인자 형식은 결과에 표시합니다. 여러 버전이 있는 함수, 부분 인덱스, 명시적으로 고정한 검색 경로도 검토 대상으로 나올 수 있습니다. 성능과 용도 확인 없이 권한이나 인덱스를 변경하지 마세요. 백업 보존 상태와 조직 권한은 프로젝트 관리 화면에서 별도로 확인합니다.

### 격리된 PostgreSQL 검사

`npm test`는 [데이터베이스 검사](../tests/postgres-regressions.cjs)를 포함합니다. DB 검사만 실행하려면 `node --test tests/postgres-regressions.cjs`를 사용합니다. 두 실행 방식 모두 운영 접속 정보나 프로젝트의 환경변수 파일을 사용하지 않습니다.

Windows 등 Linux용 서버 실행 파일이 없는 로컬 환경에서는 개발 의존성인 PGlite가 매번 새 메모리 DB를 엽니다. 마이그레이션 6개와 배포 SQL 4개를 순서대로 적용하고 예약 완료, 학원 운영과 배차, 첫 수업, 요금 권한 변경 전후, 일정과 알림을 합성 데이터로 검증합니다. 각 시나리오를 롤백한 뒤 회원과 예약이 남지 않았는지 확인합니다. 이 환경은 단일 세션만 검사합니다.

Debian 또는 Ubuntu에서 PostgreSQL 15 이상이 설치된 일반 사용자로 실행하면 아래의 동시성·복원 검사가 포함됩니다. GitHub Actions에서는 실제 서버 실행 파일이 빠지면 실패합니다.

- 테스트용 임시 클러스터를 새로 만들고 전용 파일 소켓만 사용합니다. 외부 DB 주소와 프로젝트 인증정보를 전달하지 않습니다.
- [테스트용 최소 스키마](../tests/postgres/fixture.sql)는 저장소에 없는 초기 테이블과 Auth 기능 일부만 제공합니다. 운영 복구나 신규 DB 설치에 쓰지 않습니다.
- 실제 마이그레이션 6개와 후속 배포 SQL을 적용하며 예약 상태 전환, 중복 시간, 학원 계약과 스냅숏을 검사합니다. 두 별도 세션으로 같은 시간을 요청하고, 한 세션이 대기한 후 예약과 생성 이력이 한 건씩만 남는지 확인합니다.
- 검사 SQL은 읽기 전용 트랜잭션에서 실행하고, 격리된 클러스터에서만 설정이 바뀌었을 때 경고가 발생하는지 확인합니다. 운영 DB의 전체 정책이나 백업을 검증하는 절차는 별도입니다.

### 백업 파일 복원 검사

같은 명령을 실행하면 `pg_dump`로 테스트 DB의 합성 데이터를 보관한 뒤 `pg_restore`로 새 PostgreSQL 클러스터에 복원합니다. 역할이 누락된 첫 시도가 모두 롤백되는지 확인하고, 필요한 역할을 준비한 후 다시 복원합니다.

복원 전후 모든 테스트 테이블의 행 수와 SHA-256을 대조합니다. 학습자의 본인 예약 조회, 다른 학습자의 조회 제한, 수업·숙련도 기록, 예약 당시 제휴 학원 정보와 관리자 연락 이력 추가도 확인합니다. 테스트 백업은 실행이 끝나면 삭제합니다.

운영 데이터의 복구 가능 범위는 실제로 보관 중인 백업에 따라 달라집니다. Supabase Storage에 업로드한 파일 본문은 DB 백업에 포함되지 않아 별도 보관이 필요합니다. [Supabase 백업 안내](https://supabase.com/docs/guides/platform/backups)

### 첫 도로연수 운영 규칙 · 2026년 12월 17일

학원 배차 설치 이후 [첫 수업 변경 파일](releases/first_lesson.sql) 전체를 한 트랜잭션으로 적용합니다. 이미 적용한 환경에는 다시 실행하지 않습니다. 구버전의 직접 예약·프로필 저장 호출은 차단되므로 같은 버전의 웹 배포와 함께 적용합니다. [구조 확인](checks/yata-readonly.sql)으로 새 함수와 트리거를 확인합니다.

- 신규 교관은 기본 요금 0원(미설정)으로 시작합니다. 소속 학원이 바뀌면 해당 교관의 요금·공개 상태를 초기화합니다. 운영자가 제휴 학원 관리에서 합의한 2시간 총액을 등록한 뒤 공개합니다. 대기 중인 미래 수업이 있다면 먼저 처리합니다.
- 공개 시간에는 학원 계약, 교관 자격, 동종 차량과 이동 여유시간을 반영합니다. 학원 자체 접수 현황은 별도로 대조합니다. 확정에는 첫 수업부터 배차가 필요합니다. 기록은 실제 교육한 분으로 입력하고 기존 기록은 그대로 보존합니다.
- 가입 시 명시적으로 확인한 문서 버전만 별도 보관합니다. 가입 기록을 권한 부여에 사용하지 않습니다. 예약 접수 시 해당 제휴 학원의 안내와 정보 제공 동의 버전을 함께 보관합니다. 문서나 제공 범위 변경 시 화면과 DB 버전 및 검사를 함께 갱신합니다.
- 탈퇴·열람·정정·삭제는 고객센터에서 접수합니다. 기존 회원의 기록을 자동 변경하지 않습니다. 보존 사유별 검토, 실제 파기 및 위탁 업체 처리 범위 확인은 운영 절차입니다.
- [격리 환경 검사](../tests/database-first-lesson.sql)는 임시 DB에서만 실행합니다. 이전 설치에서 유지한 계정·교관·예약·수업 내용 및 잘못된 변경의 롤백을 확인합니다.

### 학원 합의 요금의 변경 권한

[첫 수업 변경](releases/first_lesson.sql)을 적용한 다음 [요금 권한 변경](releases/lesson_rate_access.sql)을 적용합니다. 회원의 교관 요금 직접 입력·수정 권한만 회수합니다. 공개 요금 조회와 프로필 편집은 유지되며 운영자는 학원 소속과 대기 중인 요청을 확인하는 `set_lesson_price`를 이용합니다. 기존 요금과 예약 내역을 수정하지 않습니다.

[읽기 전용 검사](checks/yata-readonly.sql)의 `protected_columns`에서 요금 열이 회원과 비회원 모두 `OK`인지 확인합니다. 상위 권한이 남아 있으면 변경 전체가 롤백됩니다.

### 학원 일정과 지역 신청

요금 권한 변경 뒤 [학원 일정 변경](releases/lesson_calendar.sql)을 한 번 적용합니다. [구조 점검](checks/yata-readonly.sql)으로 예약 취소, 임시 확보, 차량 변경, 운행 중지 관련 트리거를 확인하세요. 과거 예약을 일괄 변환하지 않습니다. 기존에 배차하지 않은 향후 예약이 있는 설치 환경에서는 적용 전 별도 대조합니다.

- 신규 예약 요청은 같은 학원·차종의 한 대를 이동 시간까지 확보합니다. 학원 배차가 끝난 뒤 교관이 확정합니다. 요청 중 배차를 해제해도 차량은 계속 확보됩니다. 예약 취소 시에만 점유를 풉니다.
- 미확정 상태로 접수 후 24시간을 넘기거나 시작까지 2시간 이하이면 주의가 표시됩니다. 자동 만료 작업을 등록하지 않습니다.
- 전화·방문 예약은 날짜별로 교관과 차량을 함께 선택합니다. 정비는 차량만 지정합니다. 학원 내부 예약표와 대조한 뒤 등록하세요.
- 내 소식은 본인 예약과 희망 지역을 조회합니다. 개인 연락처나 메일 발송 없이 표시하며, 지역 알림은 동의 후 저장하고 회원이 직접 해제할 수 있습니다.
- 개인정보 요청은 본인 확인 및 보존 근거 검토를 위한 접수입니다. 관리자 화면에서 상태를 기록해도 실제 정보나 계정은 삭제되지 않습니다.
- 운영 현황의 완료 금액은 예약 당시 요금의 합계입니다. 입금 및 정산과 별도로 확인하세요.
