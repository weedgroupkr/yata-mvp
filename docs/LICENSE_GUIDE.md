# 운전면허 가이드 관리

처음 국내 1종·2종 보통 면허를 준비하는 사람이 로그인 없이 볼 수 있다. 홈과 하단 이용 안내에서 진입할 수 있다.

| 경로 | 사용자가 할 수 있는 일 | 수정할 위치 |
| --- | --- | --- |
| `/license` | 면허 종류 비교, 단계별 준비물·비용 확인, 진행 상태 표시 | `lib/license.ts`, `app/license/page.tsx`, `app/license/checklist.tsx` |
| `/license/written` | 시험 기준 확인, 공단 자료 열기, 주제별 요약 읽기와 인쇄 | `app/license/written/`, `lib/license.ts`, `lib/license-study.ts` |
| `/license/bank` | 한국어 공단 문제 검색, 유형별 연습, 40분 모의고사, 채점과 해설 | `app/license/bank/`, `lib/license-bank.ts`, `public/bank/20261130/` |
| `/license/videos` | 필기 영상 번호 선택, 문제·해설, 시험장 검색과 도로주행 코스 재생 | `app/license/videos/`, `app/license/bank/movie.tsx`, `lib/license-prep.ts` |
| `/en/license` | 외국인용 영어 안내와 신규 취득, 교환, 단기 방문, 필기자료 | `app/en/license/`, `lib/english-license.ts`, `lib/license-exchange.ts` |
| `/license/practice` | 야타 자체 문제 풀기, 잠시 멈추고 이어 풀기, 해설과 근거 확인, 오답만 다시 풀기 | `app/license/practice/`, `lib/license-study.ts` |

## 소비자 흐름 점검

- 홈의 동영상 메뉴에서 필기와 도로주행을 각각 연다. 예시 주소는 `/license/videos#written-982`와 `/license/videos#road-busan-bukbu`다. 선택을 바꾸면 이전 플레이어가 사라지고 새로고침 시 번호 또는 시험장만 복원된다.
- 빌드에서 공단 문제은행의 동영상 문항만 골라 사용한다. 영상은 재생을 눌렀을 때 불러온다. 필기 영상 완료 기록은 `bankStorage + ':watched'`에 별도로 남고 정답을 골라도 문제은행과 모의고사 성적에 영향을 주지 않는다. 문제은행 개정 시 홈과 영상 화면의 수량과 번호, 해설 그림 및 각 문항의 정답 수를 확인한다.
- 시험장의 A~D를 누를 때만 YouTube 플레이어와 [공식 IFrame API](https://developers.google.com/youtube/iframe_api_reference)를 불러온다. 공단 원본과 플레이어의 영상 ID가 같아야 한다. 자동 재생이 차단되면 영상 안의 재생 버튼을 안내한다.
- 재생 중에는 현재 영상의 마지막 재생 위치와 배속을 메모리에만 보관한다. 오류로 플레이어의 시계가 초기화되면 마지막으로 확인한 위치를 사용한다. 코스나 시험장을 바꾸면 지운다.
- YouTube가 재생 도중 HTML5 오류 5를 알리면 같은 플레이어에서 중단 위치부터 한 번 자동으로 이어 본다. 화면에 영상이 절반 넘게 보이고 온라인인 경우에만 시도한다. 일시 정지 상태, 백그라운드 탭, 삽입 제한이나 삭제 등 다른 오류에는 자동 재생을 시도하지 않는다.
- 자동 복구가 실패하거나 오류가 반복되면 중단 시점부터 직접 다시 시도하거나 YouTube에서 이어 볼 수 있다. 자동 재생 차단 시에는 영상 안의 재생 버튼을 안내한다. 재생 위치를 알 수 없으면 처음부터 연다.
- 자동 검사에서는 외부 플레이어와 API를 대체한다. 운영 확인은 실제 코스에서 진행한다. 영상의 처음부터 끝까지 재생된 구간과 종료 신호를 확인하고, 외부 플레이어가 멈추면 기기와 브라우저, 발생 위치, 다시 시도 결과를 기록한다. 링크 응답이나 재생 시작만으로 완료 처리하지 않는다.
- Chrome에서 중단이 반복되면 같은 코스와 공단 원본을 일반 게스트 창에서도 확인한다. 자동 검사 프로필과 일반 창은 결과를 나눠 기록한다. 오류 5만으로는 구체적인 원인을 확정할 수 없다.

- 취득 가이드에서 면허 종류를 선택하고 완료 표시를 한다. 다음 단계 버튼은 해당 안내를 열기만 하며 완료로 바꾸지 않는다. 다른 탭의 필기 자료에서 면허 종류를 바꾼 뒤에도 완료 표시와 오답이 유지되는지 확인한다. 일반 면허증과 모바일 IC 면허증의 총액은 발급비 차이만 반영한다.
- 필기시험 당일 안내를 펼친 채 A4로 인쇄한다. 화면상의 접수 안내, 남은 시험 시간과 메뉴는 인쇄물에서 제외한다. 두 면허의 기준과 요약 12개가 한 장에 들어가는지 확인한다.
- 자체 연습 문제는 이 탭의 `sessionStorage`에 문제 ID, 선택, 현재 위치와 복습 여부를 저장한다. 잠시 멈추거나 새로고침해도 같은 문제로 돌아갈 수 있다. 채점한 답은 잠그고 결과까지 보면 이어 풀기 기록은 비운다. 다른 탭과 공유하는 오답 기록은 별개다.
- 공단 문제은행의 검색어, 유형, 상태 필터, 페이지도 탭별로 보관한다. 검색 결과에서 문항을 열고 새로고침한 뒤 목록으로 돌아가 조건을 확인한다. 그림을 확대·축소하거나 다시 불러와도 선택한 답이 유지되는지 확인한다.
- 모의고사 중 다른 가이드 페이지로 이동해도 시간은 계속 흐른다. 진행 중인 회차의 기준 점수는 시작 시점에 고정한다. 시험 시간이 지난 뒤 다시 들어오면 한 번만 채점한다. 유형별 점수의 합과 총점이 같아야 하며 유형별 복습은 해당 유형의 오답과 미완료만 포함한다.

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
4. 판본이 바뀌면 기존 변환기를 그대로 적용하지 않는다. 데이터 이용 조건과 시행일, 문제 구성, 원본 표기 예외를 확인한 뒤 새 버전으로 내보낸다. `lib/license.ts`, `lib/license-bank.ts`, 화면의 문항 수와 테스트 기대값도 함께 고친다. 아래 전수 검증을 마치고 변경 내역을 검토한 뒤 `tests/license-bank.cjs`의 정답 및 전체 자료 검사값을 갱신한다.
5. 모의고사는 1·2종 보통의 일반 학과시험을 연습한다. 브라우저에는 판본별로 문제 번호와 선택, 마지막 정오답, 책갈피, 최근 5회 점수, 진행 중인 회차와 마감 시각을 저장한다. 초기화는 해당 판본에만 적용한다. 같은 브라우저의 탭들은 한 회차를 공유한다.
   - [공단 안내](https://www.safedriving.or.kr/dtGuide/selectDtGuide08.do?menuCd=MN-PO-1114)와 [법제처 시험 안내](https://www.easylaw.go.kr/CSP/CnpClsMain.laf?csmSeq=668&ccfNo=2&cciNo=2&cnpClsNo=1)를 대조한다. 객관식 40문항, 40분, 100점 만점에 1종 보통 70점 이상, 2종 보통 60점 이상이다. 도로교통법 시행규칙 제63조에 따라 병합 필기시험의 과목별 출제비율은 도로교통 법령 등 95%, 차량 관리 및 점검요령 등 5%다.
   - [공단 한국어 공지](https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardKor.do?bbscttSn=1955&menuCd=MN-PO-1151)는 40문항의 임의 출제를 안내한다. 공지와 382쪽 원본에서는 보통면허별 제외 번호, 유형별 고정 수량과 배점표를 확인할 수 없었다. 야타에서는 대형·특수 관련 50문항과 안전표지 931번까지 통합판 1,136문항 전부를 연습 후보로 사용한다. 공단의 실제 면허별 출제 범위는 이와 다를 수 있다.
   - 도로교통 법령 등 38문항, 관리·점검 2문항(각 2점, 3점)과 개별 문항의 과목 분류는 야타의 연습 기준이다. 판본 변경 시 `vehicleCare`의 점검·장치·고장 대처·경제운전 문항과 표지의 정답 수 예외를 재검토한다.
   - 문장 1답 17×2점, 문장 2답 4×3점, 사진·일러스트 합계 13×3점, 표지 5×2점, 영상 1×5점으로 연습한다. [운전면허 PLUS](https://app.drivingplus.me/exam/notice?sub=notice&type=written)와 [한합](https://hanhap.com/drive/ko/guide)은 사진 6·일러스트 7, [CBT 따다](https://ddadacbt.com/category.php?cert_id=6629)는 사진 7·일러스트 6으로 안내한다. 이들 민간 자료를 참고해 기본 구성은 6·7로 유지하며 ‘모의고사 구성과 채점 방법’에서 7·6도 선택할 수 있다. `examPlan`으로 배점표, 출제, 이어 풀기를 함께 검증한다. 저장된 번호에서 사진 수를 복원하므로 기존 회차도 그대로 유지된다.
   - 사진 100문항(681~780번)과 일러스트 85문항(781~865번)은 모두 5지 2답이다. 안전표지 100문항 중 931번은 원본 309쪽의 4지 2답 문항이다. 정답 ③, ④를 순서와 무관하게 모두 고르면 야타에서는 표지형 2점을 준다. 복수정답은 부분점수가 없다.
6. 응시 화면은 야타에서 설계했다. 공단의 시험 종료 즉시 결과 표시 안내에 맞춰 제출 직후 점수와 모의고사 합격 여부를 표시한다.
   - 응시 중에는 회차 번호만 표시하고 공단 문제 번호, 책갈피, 해설, 학습 메뉴를 숨긴다. 큰 화면은 오른쪽에, 작은 화면은 ‘답안지’ 버튼 안에 40문항의 상태를 표시한다. 복수정답을 일부만 선택한 문항은 미완료로 센다. 답안지와 그림 확대 화면에서도 시간이 흘러야 한다.
   - ‘그만두기’에서 ‘채점 없이 종료’를 선택하면 해당 회차의 답안만 버린다. ‘가이드로 나가기’는 브라우저에 저장이 가능할 때만 제공하고, 마감 시각을 유지한다.
   - 시간 만료 시 자동 제출하며 미완료 문항은 해당 시험에서 0점이다. 빈 답과 일부만 고른 답은 결과에서 다시 풀 수 있으며 기존 학습 진도와 오답 목록은 바뀌지 않는다.
7. 35개 영상은 재생을 누를 때만 야타의 모바일용 MP4를 요청한다. 모의고사 도중에는 재생 실패 시에만 공단 원본 다운로드 링크를 제공한다. 정답이 포함된 게시물은 채점 뒤에 표시한다. 재생 실패 시 다시 시도할 수 있다. 모의고사에서 원본이 WMV인 문항의 재생에 실패하면 답을 고르기 전에 같은 배점의 원본 MP4 문항으로 교체할 수 있다. 교체 전후 마감 시각과 다른 문항의 답이 유지되는지 확인한다.
8. 이번 판의 [986번 공단 게시물](https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardMovie.do?bbscttSn=1710&menuCd=MN-PO-1153)에 연결된 MP4는 파일명 끝에 998이 표시된다. 게시물의 문제와 영상 장면은 986번 주거지역 내용과 일치한다. 파일명이 수정되거나 판본이 바뀌면 영상 안내 문구를 다시 확인한다.

## 원본 대조와 재검증

1. 검수 환경에 `pypdf==6.21.4`, `pdfplumber==0.11.9`, `Pillow`를 준비한다. 저장소 루트에서 `python scripts/license-bank/verify.py <공단 PDF 경로>`를 실행한다. 마지막 인수에 `questions.json`과 그림을 내려받은 폴더를 지정하면 실제 배포본도 검사할 수 있다.
2. 검증기는 변환기와 독립적으로 PDF의 문항 번호, 쪽수, 질문, 보기 순서, 상황 설명, 정답과 해설을 대조한다. 줄바꿈·공백과 한컴 전용 따옴표를 통일한다. 39·466번의 첫 보기 기호, 418번의 출처 표제, 931번의 A·B 위치 설명은 이 판의 예외다. 원본 문구와 일치하는지를 검증하며 원본 자체의 법령 해석을 판정하지 않는다.
3. JPEG는 원본 바이트, 434번 PNG는 디코딩한 RGB 픽셀을 비교한다. 921번은 PDF의 표 경계선을 별도로 찾아 18개 칸을 대조한다. 원본에서 그림이 들어간 위치와 모바일 줄바꿈은 125·132·306·320·326쪽을 열어 채점 후 화면과 비교한다. 964번의 공단 해설은 그림만 있으며 화면에는 내용을 읽을 수 있게 그림 설명도 표시한다.
4. `npm test`는 확인한 전체 자료와 그림의 SHA-256 검사값, 모든 선택 조합의 정오 판정을 검사한다. 운영 배포 후에는 배포된 자료를 내려받아 같은 원본으로 다시 검사한다. 공단 PDF 링크는 해당 쪽을 지정하며 다운로드 방식으로 열릴 때는 화면에 안내한 쪽수를 참조한다.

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

## 외국인을 위한 영어 가이드

- `/en/license`에서 신규 취득(`new`), 교환(`exchange`), 방문 운전(`visit`), 영어 필기자료(`written`)로 이동한다. 한국어 가이드와 시험 기록은 그대로 둔다. 준비물 체크는 탭의 `sessionStorage`에 항목 번호만 보관한다. 체크리스트 순서를 바꾸면 저장 키 버전도 올린다.
- 신규 면허는 [법제처 연령·등록 요건](https://www.easylaw.go.kr/CSP/csp7/intlLifeLawDetail/getIntlLifeLawDetail.do?csmfldSeq=2496&lang=en), [공단 절차](https://www.safedriving.or.kr/enGuide/selectEnGuide01.do), [한국어 수수료표](https://www.safedriving.or.kr/dtGuide/selectDtGuide17.do?menuCode=MN-PO-1117)를 대조한다. 일반 신체검사는 한국어 수수료표의 7,000원을 적용했다. 영문 절차에 남은 6,000원과 다르다.
- 2026년 4월 6일 [경찰청 고시 제2026-6호](https://www.law.go.kr/admRulInfoP.do?admRulSeq=2100000277080)와 [공단 인정 목록](https://www.safedriving.or.kr/diGuide/selectDiGuide07Pop.do)의 133개 항목 중 인도·이라크·멕시코·캐나다·미국은 세부 지역을 확인한다. 외국 면허 발급지별 통상 필기시험 규칙만 표시한다. 뉴질랜드, 미국 일부 주, 체류자격과 가족 예외는 [한국어 교환 요건](https://www.safedriving.or.kr/diGuide/selectDiGuide05.do?menuCode=MN-PO-1213)과 [유의사항](https://www.safedriving.or.kr/diGuide/selectDiGuide08.do)을 함께 확인한다. 인디애나는 인정 목록에 없고 공단이 별도로 필기를 안내하므로 면제를 표시하지 않는다.
- 단기 운전은 [도로교통법 제96조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1030973589)와 [법제처 안내](https://www.easylaw.go.kr/CSP/csp7/intlLifeLawDetail/getIntlLifeLawDetail.do?csmfldSeq=2332&itrfldNo=1&itritmNo=1&itrrlNo=1&lang=en)를 대조한다. 교환 시 시험 면제 목록을 방문 운전 자격 판단에 사용하지 않는다.
- [영어 원본 공지](https://www.safedriving.or.kr/subExamBoard/selectSubExamBoardEngInfo.do?bbscttSn=1958&menuCd=MN-PO-1152)의 게시물 번호, 첨부파일 주소, 시행일과 각 쪽의 첫 문항 번호를 함께 갱신한다. 2026년 11월 30일 시행본은 372쪽, 1,136문항이다. 영문 PDF에서 각 쪽의 문항 번호와 정답 칸 수가 일치하고 번호가 1부터 연속인지 확인한다. 다운로드되는 브라우저를 위해 실제 쪽수도 표시한다. 한국어 PDF와 쪽수가 다르다.
- `tests/license.cjs`와 `tests/browser/english-license.cjs`에서 발급지 변경 시 지역 초기화, 예외, 별도 체크리스트, 문제 번호 경계, 한국어 복귀를 검사한다. 공식 외부 링크와 영문 PDF 판본은 개정 때 다시 확인한다.

## 한국 면허의 해외 교환

- `/license/abroad`와 `/en/license/abroad`는 한국에서 시험을 통과한 일반 승용차 운전자를 다룬다. [공단의 해외 교환 관련 안내](https://www.safedriving.or.kr/diGuide/selectDiGuide08.do?menuCd=MN-PO-1213)에 따라 목적지 관할청의 기준을 확인한다. 외국 면허의 국내 교환용 국가 목록과 영문운전면허증 인정 지역을 해외 교환 판단에 쓰지 않는다.
- `lib/license-abroad.ts`의 지역별 링크에서 시험, 서류와 신청일 기준을 대조해 두 언어의 문구와 검토일을 함께 변경한다. 현지 운전 허용 기한과 면허 교환 신청 기한을 구분한다. [텍사스 DPS 원문](https://www.dps.texas.gov/section/driver-license/moving-texas-guide-driver-licenses-and-ids)의 원본 반납 조건, [온타리오 DriveTest](https://drivetest.ca/licences/exchanges-foreign-licences/licence-exchanges-cars-trucks-vans/)의 South Korea 항목, [NSW 시행일](https://www.nsw.gov.au/driving-boating-and-transport/driver-and-rider-licences/visiting-moving-nsw/moving-overseas-licence/test-exemptions)을 별도로 확인한다.
- 기존 지역 ID는 공유 URL의 해시와 탭별 준비 기록에 쓰인다. 다른 지역에 재사용하지 않는다. 항목 순서나 의미를 바꿀 때는 준비 기록 키 버전을 올린다. 지역 정보는 URL 조각에만 포함하고, 준비 상태는 현재 탭의 sessionStorage에 둔다.
- `tests/license.cjs`와 `tests/browser/license-abroad.cjs`에서 지역 구분, 시행일, 언어 전환, 기록 분리, 미등록 지역과 양방향 이동을 검사한다. 링크를 수정할 때는 공식 기관의 페이지 제목과 본문도 확인한다.

## 시험 준비 자료 관리

- `/license/test-prep`와 `/en/license/test-prep`는 1·2종 보통 신규 응시자를 위한 단계별 자료다. 주소 뒷부분에 단계와 시험장 ID를 함께 둔다. 예를 들어 `#road-busan-bukbu`는 부산북부 도로주행 안내다. 날짜와 답안은 URL에 넣지 않는다.
- `lib/license-prep.ts`의 시험장명·주소는 [공단 시험장 목록](https://www.safedriving.or.kr/etGuide/selectEtGuide05.do?menuCd=MN-PO-1713) 및 [영문 목록](https://www.safedriving.or.kr/enGuide/selectEnGuide21.do)과 대조하고, [신체검사 안내](https://www.safedriving.or.kr/dtGuide/selectDtGuide07.do?menuCd=MN-PO-1113)에서 병원 방문이 필요할 수 있는 시험장을 확인한다. 공지의 지역·시험장 번호는 공단의 분류 번호를 사용한다. 부산 코스 영상 검색어는 남부와 북부다. 27개 시험장의 공지에 실제 해당 지점이 나오며 [코스 영상](https://www.koroad.or.kr/main/board/27/board_list.do)에 A~D가 있는지 확인한다. 중복 게시물과 예비 경로는 별도로 보고 최신 시험장 공지를 우선한다.
- `lib/license-test-guide.ts`와 `lib/license-scenarios.ts`는 [기능 채점표 제2호](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=161794607#page=2), [도로주행 채점표](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=161794629), [주행연습 표지](https://www.law.go.kr/LSW/flDownload.do?flSeq=172204731)를 기준으로 양쪽 언어를 함께 갱신한다. 채점표 맨 앞의 1종 대형 기준과 혼동하지 않는다. 감점·실격 연습은 단일 상황을 판단하는 자체 문항이다. 순서나 답을 변경할 때는 탭별 저장 키의 버전도 변경한다.
- [학과시험](https://www.safedriving.or.kr/dtGuide/selectDtGuide08.do?menuCd=MN-PO-1114)·[기능](https://www.safedriving.or.kr/dtGuide/selectDtGuide09.do?menuCd=MN-PO-1115)·[도로주행](https://www.safedriving.or.kr/enGuide/selectEnGuide10.do)의 재응시 대기 일수와 [예약 일정](https://www.safedriving.or.kr/drvLicnsExam/selectDrvLicnsExamSchedule.do?menuCd=MN-PO-1131)을 구분한다. 날짜 계산은 월말과 윤년, 잘못된 입력을 검사한다. 시험장 접수나 예약 변경은 이용자가 공단에서 직접 진행한다.
- 코스별 바로가기는 공단 목록에서 영상 ID를 추출해 [한국도로교통공단 공식 채널](https://www.youtube.com/@KoROAD_official)의 게시자와 시험장·코스명을 대조한 자료다. 제목, 게시자, 링크 상태를 다시 확인하고 `lib/license-prep.ts`의 시험장별 A~D 순서와 두 PDF의 2쪽을 함께 갱신한다. 예비 코스는 기본 4코스에 넣지 않는다. 촬영 이후 변경된 경로는 시험장 공지를 우선한다.
- 2026. 12. 28. 확인 시 대구·충주 A~D와 포항 A는 URL에 중복된 물음표가 있어 영상 번호로 주소를 정리했다. 안산의 중복 게시물은 공개 정보가 확인된 네 건을 사용했다. 대전 B와 태백 A~D는 기존 목록에서 영상 정보를 확인할 수 없어 공식 채널에서 확인한 다른 게시물로 연결했다.
- `public/study/YATA-driving-test-{ko,en}.pdf`는 두 언어의 8쪽짜리 실전 노트다. 단계별 화면 인쇄와 별도로 제공한다. 비용, 시험장, 법령, 해설이 바뀌면 본문과 두 파일을 함께 갱신하고 자료 확인일을 표시한다. 2쪽의 공지·영상, 5·8쪽의 감점·실격 해설, QR의 언어와 단계를 점검한다.
- `tests/license.cjs`와 `tests/browser/license-test-prep.cjs`에서 지역별 링크, 감점과 실격, 화면을 전환해도 복원되는 연습 결과를 검증한다. 두 언어 인쇄 화면의 시험장명·해설·페이지 나눔도 확인한다.
