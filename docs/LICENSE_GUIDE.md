# 운전면허 가이드 관리

처음 국내 1종·2종 보통 면허를 준비하는 사람이 로그인 없이 볼 수 있다. 홈과 하단 이용 안내에서 진입할 수 있다.

| 경로 | 사용자가 할 수 있는 일 | 수정할 위치 |
| --- | --- | --- |
| `/license` | 면허 종류 비교, 단계별 준비물·비용 확인, 진행 상태 표시 | `lib/license.ts`, `app/license/page.tsx`, `app/license/checklist.tsx` |
| `/license/written` | 시험 기준 확인, 공단 자료 열기, 주제별 요약 읽기와 인쇄 | `app/license/written/`, `lib/license.ts`, `lib/license-study.ts` |
| `/license/practice` | 야타 자체 문제 풀기, 해설과 근거 확인, 오답만 다시 풀기 | `app/license/practice/`, `lib/license-study.ts` |

## 공식 자료 개정 시

1. [한국도로교통공단 문제은행 목록](https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKorList.do)에서 보통 면허에 적용되는 판본과 시행일을 확인한다. 예정된 개정판과 현재 적용되는 판본을 구분한다. `lib/license.ts`의 `sources.korean`과 `bankEffective`를 함께 고친다. 한국어, 동영상, 외국어, 접근성 자료의 연결 대상도 확인한다.
2. [시험 순서](https://www.safedriving.or.kr/dtGuide/selectDtGuide01.do?menuCd=MN-PO-1111), [준비물 및 수수료](https://www.safedriving.or.kr/dtGuide/selectDtGuide17.do?menuCode=MN-PO-1117), [학과시험](https://www.safedriving.or.kr/dtGuide/selectDtGuide08.do?menuCd=MN-PO-1114)에서 변경된 조건을 대조한다. 면허별 기준은 `categories`, 공통 시험 정보는 `writtenExam`, 취득 절차는 `steps`에서 고친다. 시험장 직접 응시 예상액은 단계별 수수료의 합이다. 재응시, 학원 수업, 사진 촬영 등 별도 비용을 구분한다.
3. [도로교통법](https://www.law.go.kr/법령/도로교통법)과 [시행규칙](https://www.law.go.kr/법령/도로교통법시행규칙)의 시행일과 해당 조문을 확인한다. 연습면허 안내와 정식 면허 소지자용 야타 도로연수 안내를 구분한다. 학습 진도는 예약 자격이나 면허 소지 여부를 인증하지 않는다.
4. 실제 확인을 마친 날짜로 `checkedOn`을 갱신한다. 인쇄 자료는 필기 페이지의 내용과 인쇄 스타일을 사용한다. 외부로 제공할 PDF는 이 페이지에서 다시 인쇄한다.

## 문제 추가 및 검토

- `lib/license-study.ts`의 `questions`에 직접 작성한 상황을 추가한다. `rule`은 필기 핵심 정리와 인쇄본에 같이 나온다. `article`은 해설과 요약에 표시되는 도로교통법 조 번호다.
- 보기 3개 중 정답이 하나인지 검토한다. `answer`는 첫 번째 보기가 0이다. 실제 시험의 배점이나 합격 가능성을 추정하는 데 사용하지 않는다.
- 단계 및 문항 ID는 저장된 진도와 오답의 기준이다. 뜻이 바뀌는 경우 새 ID를 부여한다. 면허 종류, 완료 단계, 아직 틀린 문제의 ID는 브라우저 저장소의 `yata:license:v1`에만 보관한다. 브라우저를 공유하면 기록이 함께 보인다.
- `tests/license.cjs`와 `tests/browser/license.cjs`의 문항 수와 정답 기대값을 확인한다. `npm test`, `npm run typecheck`, `npm run build`를 실행하고 [브라우저 검사](../DEPLOY_TEST.md)를 진행한다. 자동화에서는 외부 주소를 확인하므로 공단의 실제 게시물과 첨부 파일은 따로 확인한다.
- A4 인쇄본에서 두 면허의 기준, 본문, 출처 링크가 잘리는지 확인한다. 주제를 늘릴 때는 페이지 나눔과 인쇄 분량 검사도 함께 검토한다.
