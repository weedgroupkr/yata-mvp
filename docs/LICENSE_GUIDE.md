# 운전면허 가이드 관리

처음 국내 1종·2종 보통 면허를 준비하는 사람이 로그인 없이 볼 수 있다. 홈과 하단 이용 안내에서 진입할 수 있다.

| 경로 | 사용자가 할 수 있는 일 | 수정할 위치 |
| --- | --- | --- |
| `/license` | 면허 종류 비교, 단계별 준비물·비용 확인, 진행 상태 표시 | `lib/license.ts`, `app/license/page.tsx`, `app/license/checklist.tsx` |
| `/license/written` | 시험 기준 확인, 공단 자료 열기, 주제별 요약 읽기와 인쇄 | `app/license/written/`, `lib/license.ts`, `lib/license-study.ts` |
| `/license/bank` | 한국어 공단 문제 검색, 유형별 연습, 40분 모의고사, 채점과 해설 | `app/license/bank/`, `lib/license-bank.ts`, `public/bank/20261130/` |
| `/license/practice` | 야타 자체 문제 풀기, 해설과 근거 확인, 오답만 다시 풀기 | `app/license/practice/`, `lib/license-study.ts` |

## 공식 자료 개정 시

1. [한국도로교통공단 문제은행 목록](https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKorList.do)에서 보통 면허에 적용되는 판본과 시행일을 확인한다. 예정된 개정판과 현재 적용되는 판본을 구분한다. `lib/license.ts`의 `sources.korean`과 `bankEffective`를 함께 고친다. 한국어, 동영상, 외국어, 접근성 자료의 연결 대상도 확인한다.
2. [시험 순서](https://www.safedriving.or.kr/dtGuide/selectDtGuide01.do?menuCd=MN-PO-1111), [준비물 및 수수료](https://www.safedriving.or.kr/dtGuide/selectDtGuide17.do?menuCode=MN-PO-1117), [학과시험](https://www.safedriving.or.kr/dtGuide/selectDtGuide08.do?menuCd=MN-PO-1114)에서 변경된 조건을 대조한다. 면허별 기준은 `categories`, 공통 시험 정보는 `writtenExam`, 취득 절차는 `steps`에서 고친다. 시험장 직접 응시 예상액은 단계별 수수료의 합이다. 재응시, 학원 수업, 사진 촬영 등 별도 비용을 구분한다.
3. [도로교통법](https://www.law.go.kr/법령/도로교통법)과 [시행규칙](https://www.law.go.kr/법령/도로교통법시행규칙)의 시행일과 해당 조문을 확인한다. 연습면허 안내와 정식 면허 소지자용 야타 도로연수 안내를 구분한다. 학습 진도는 예약 자격이나 면허 소지 여부를 인증하지 않는다.
4. 실제 확인을 마친 날짜로 `checkedOn`을 갱신한다. 인쇄 자료는 필기 페이지의 내용과 인쇄 스타일을 사용한다. 외부로 제공할 PDF는 이 페이지에서 다시 인쇄한다.

## 한국어 공단 문제은행 관리

한국도로교통공단의 [한국어 게시물](https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955&menuCd=MN-PO-1151)에서 제공하는 [2026년 11월 30일 시행 PDF](https://www.koroad.or.kr/file/FileDown.do?atchFileId=FID00143753&fileSn=0)와 [공공데이터포털 이용 안내](https://www.data.go.kr/data/15054986/fileData.do)를 기준으로 한다. 보통·대형·특수 통합 문항이며 이륜차 문제는 별도 자료다. 원본과 웹 자료의 번호는 같다.

1. 로컬 편집 환경에서 위 PDF를 받아 Python 3.11 이상과 `pypdfium2==5.13.0`, `Pillow`를 준비한다. 저장소 루트에서 `python scripts/license-bank/import.py <PDF경로>`를 실행한다. 기존 판본의 SHA-256, 페이지 수, 문항 순서, 답 개수, 보기와 이미지 수를 확인한다. 빌드와 사이트 이용 시에는 Python이 필요 없다.
2. 원본은 382쪽, 문항은 1,136개다. 681~780번은 사진, 781~865번은 일러스트, 866~965번은 표지, 966~1000번은 영상 유형이다. 1001번 이후도 문장형이다. 그림 285개와 채점 후 표시하는 해설 이미지 5개를 분리한다. 931번은 정답 두 개와 그림 밖의 A·B 라벨을 확인한다.
3. [공단 동영상 자료](https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardMovieList.do?menuCd=MN-PO-1153)에서 번호별 최신 게시물을 확인한다. `scripts/license-bank/videos.json`에는 게시물 번호, 파일 ID, 파일 순번과 형식을 기록한다. 973~977번처럼 같은 ID에 여러 첨부 파일이 있으므로 순번까지 대조한다. 영상 원본은 공단 링크에서 열고 게시물에는 정답이 노출될 수 있음을 표시한다.
4. 판본이 바뀌면 기존 변환기를 그대로 적용하지 않는다. 데이터 이용 조건과 시행일, 문제 구성, 원본 표기 예외를 확인한 뒤 새 버전으로 내보낸다. `lib/license.ts`, `lib/license-bank.ts`, 화면의 문항 수와 테스트 기대값도 함께 고친다. 정답만 별도 PDF 판독기로 전수 추출해 질문별로 비교한 뒤 `tests/license-bank.cjs`의 정답 검사값을 갱신한다.
5. 모의고사는 야타의 연습용 배점을 적용한다. 실제 시험의 무작위 출제나 합격을 예측하는 기능은 제공하지 않는다. 브라우저에는 판본별로 문제 번호와 선택, 마지막 정오답, 책갈피, 최근 5회 점수, 진행 중인 회차와 마감 시각을 저장한다. 초기화는 해당 판본에만 적용한다. 같은 브라우저의 탭들은 한 회차를 공유한다.
6. 시간 만료 시 자동 제출하며 미완료 문항은 해당 시험에서 0점이다. 빈 답과 일부만 고른 답은 결과에서 다시 풀 수 있으며 기존 학습 진도와 오답 목록은 바뀌지 않는다. 그만두기를 확인하면 해당 시험의 답안만 버리고 채점하지 않는다.
7. 35개 영상은 재생을 누를 때만 야타의 모바일용 MP4를 요청한다. 공단 원본 다운로드 링크는 항상 제공하고 정답이 포함된 게시물은 채점 뒤에 표시한다. 재생 실패 시 다시 시도할 수 있다. 모의고사에서 원본이 WMV인 문항의 재생에 실패하면 답을 고르기 전에 같은 배점의 원본 MP4 문항으로 교체할 수 있다. 교체 전후 마감 시각과 다른 문항의 답이 유지되는지 확인한다.
8. 이번 판의 [986번 공단 게시물](https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardMovie.do?bbscttSn=1710&menuCd=MN-PO-1153)에 연결된 MP4는 파일명 끝에 998이 표시된다. 게시물의 문제와 영상 장면은 986번 주거지역 내용과 일치한다. 파일명이 수정되거나 판본이 바뀌면 영상 안내 문구를 다시 확인한다.

## 모바일 영상 점검

- 한국도로교통공단 제공 원본 35개를 번호와 첨부 순번으로 대조한다. 원본은 저장소 밖에 보관한다. `scripts/license-bank/movie-source.json`에는 원본의 SHA-256, 크기, 길이, 프레임 수와 음성 트랙 유무를 기록하고 모바일용 파일의 SHA-256과 크기를 함께 기록한다.
- 재생용 파일은 `public/bank/20261130/mobile-v1/`에서 정적으로 제공한다. 배포 중 외부 공단 서버나 인코더를 사용하지 않는다. 다시 변환할 때는 Python 3과 FFmpeg 7 이상을 준비하고 `npm run prepare:movies -- --originals <원본 폴더> --out <검수 폴더>`를 실행한다. 파일명은 `966.wmv`, `973.mp4`와 같이 문항 번호와 원본 확장자 소문자로 맞춘다. 필요하면 `--ffmpeg <실행 파일>`로 경로를 지정한다.
- 1280×720 H.264, 원본에 오디오가 있을 때만 AAC로 변환한다. WMV에 첨부된 표지는 영상으로 취급하지 않는다. 원본과 재생본을 끝까지 디코딩하여 프레임 수, 재생 길이, 음성 유무를 확인한다. 인코더에 따라 파일 해시가 다를 수 있으므로 검수 후 파일과 메타데이터를 함께 갱신한다.
- `npm test`에서 35개 전체의 파일 무결성과 앞부분의 재생 색인을 검사한다. 배포 후 966~1000번을 모두 열어 요청 전 다운로드가 없는지, `video/mp4`와 범위 요청(206)을 지원하는지, 재생 종료와 다시 보기, 오류 복구 및 채점이 되는지 확인한다.

## 야타 자체 문제 추가 및 검토

- `lib/license-study.ts`의 `questions`에 직접 작성한 상황을 추가한다. `rule`은 필기 핵심 정리와 인쇄본에 같이 나온다. `article`은 해설과 요약에 표시되는 도로교통법 조 번호다.
- 보기 3개 중 정답이 하나인지 검토한다. `answer`는 첫 번째 보기가 0이다. 실제 시험의 배점이나 합격 가능성을 추정하는 데 사용하지 않는다.
- 단계 및 문항 ID는 저장된 진도와 오답의 기준이다. 뜻이 바뀌는 경우 새 ID를 부여한다. 면허 종류, 완료 단계, 아직 틀린 문제의 ID는 브라우저 저장소의 `yata:license:v1`에만 보관한다. 브라우저를 공유하면 기록이 함께 보인다.
- `tests/license.cjs`와 `tests/browser/license.cjs`의 문항 수와 정답 기대값을 확인한다. `npm test`, `npm run typecheck`, `npm run build`를 실행하고 [브라우저 검사](../DEPLOY_TEST.md)를 진행한다. 자동화에서는 외부 주소를 확인하므로 공단의 실제 게시물과 첨부 파일은 따로 확인한다.
- A4 인쇄본에서 두 면허의 기준, 본문, 출처 링크가 잘리는지 확인한다. 주제를 늘릴 때는 페이지 나눔과 인쇄 분량 검사도 함께 검토한다.
