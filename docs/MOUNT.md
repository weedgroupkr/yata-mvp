# KOMPASS 아래 야타 운영하기

[야타](https://www.weedkompass.kr/yata)는 별도 Next.js 프로젝트입니다. KOMPASS 자체 빌드나 DNS를 변경하지 않고 두 Vercel 프로젝트의 경로 규칙으로 연결합니다.

## 주소 처리

- 기존 대표 주소 설정에 따라 `weedkompass.kr`은 같은 경로의 `www.weedkompass.kr`로 이동합니다.
- KOMPASS는 호스트가 `www.weedkompass.kr`일 때만 `^/(yata(?:/.*)?)$`를 `https://yata-mvp-gules.vercel.app/$1`로 내부 연결합니다. 주소창은 그대로 유지하고 요청의 Cookie와 Authorization 헤더는 전달하지 않습니다. 야타는 자체 Supabase 프로젝트에 브라우저에서 직접 연결합니다.
- 야타 프로젝트의 이전 공개 호스트에서 첫 화면과 기존 페이지 주소는 새 주소로 임시 이동합니다. 원본의 `/yata`와 그 하위 경로는 절대 이 규칙에 포함하지 마세요. 내부 연결이 되풀이됩니다.
- Supabase에 등록하는 가입 확인과 비밀번호 복구 반환 주소는 기존 야타 호스트의 `/auth/callback`, `/reset-password`를 유지합니다. 브라우저가 새 주소의 해당 화면으로 이동합니다. 반환 주소가 바뀌면 `lib/site-path.ts`와 실제 허용 목록을 함께 검토하세요. 카카오 지도 JavaScript 키에는 새 웹 도메인도 허용해야 합니다.
- 이전 주소의 로그인 상태와 브라우저에 저장한 학습 기록은 도메인별로 분리됩니다. 회원 데이터베이스를 옮기지 않습니다.

## 개발과 확인

Vercel에서는 기본 경로가 `/yata`입니다. 로컬과 독립 브라우저 검사는 기본값이 `/`입니다. 링크와 라우터에는 사이트 내부 경로를 그대로 넘깁니다. 브라우저가 직접 요청하는 이미지, 문제은행, PDF, 주소 변경에는 `sitePath`를 사용합니다. 서버에서 파일을 읽을 때는 접두사를 붙이지 않습니다.

1. 평소처럼 `npm run check`와 `npm run test:browser`를 실행합니다.
2. 별도로 `YATA_BASE_PATH=/yata`를 설정하고 `npm run build` 후 같은 설정으로 `npm start -- --hostname 127.0.0.1 --port 3041`을 실행합니다.
3. 다른 터미널에서 `node tests/browser/mount.cjs`를 실행합니다. WebKit은 `YATA_WEBKIT=1`, 공개 사이트 점검은 `YATA_MOUNT_LIVE=1`을 추가합니다. 외부 영상 플레이어는 모의 응답을 사용합니다.
4. 배포는 야타 빌드, KOMPASS의 내부 연결, 기존 야타 주소의 이동 순서로 적용합니다. 첫 화면과 하위 페이지, 새로고침, 주소의 검색 조건과 책갈피, MP4 부분 요청, PDF, 기존 KOMPASS 첫 화면을 확인합니다.
5. 문제가 있으면 먼저 기존 야타 주소의 이동 규칙을 끄고, KOMPASS에서 야타 경로 규칙만 끕니다. 필요할 때만 야타 프로젝트를 이전 정상 배포로 복구합니다.
