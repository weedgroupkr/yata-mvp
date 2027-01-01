# 위드그룹 홈페이지에서 야타 운영하기

[야타](https://www.weedgroupkr.com/yata)는 위드그룹 홈페이지의 `/yata`에서 열리며, 별도 Next.js 프로젝트로 배포합니다.

## 주소 처리

- 위드그룹 홈페이지의 `worker/yata.ts`가 `/yata`와 그 하위 경로의 GET, HEAD 요청을 `https://yata-mvp-gules.vercel.app`의 같은 경로로 전달합니다. 홈페이지의 쿠키와 인증 헤더는 전달하지 않습니다. 영상 구간 요청과 Next.js 페이지 전환에 필요한 헤더는 유지합니다.
- `weedgroupkr.com/yata`는 `www.weedgroupkr.com/yata`로 이동합니다. 홈페이지와 기존 서비스 소개 페이지인 `/business/yata`는 그대로 운영합니다.
- 이전 KOMPASS의 `/yata`와 이전 야타 공개 주소는 위드그룹 홈페이지의 해당 경로로 이동합니다. 원본 서버의 `/yata`와 하위 경로는 리디렉션에서 제외합니다. 이 경로를 변경하면 순환 이동이 발생합니다.
- 회원 가입과 비밀번호 재설정 이메일은 Supabase에 이미 등록된 원본 호스트의 `/auth/callback`, `/reset-password`로 돌아간 뒤 위드그룹의 해당 페이지로 이동합니다. 변경 시 `lib/site-path.ts`와 허용 목록을 함께 확인합니다. 카카오 지도 JavaScript SDK에는 `https://www.weedgroupkr.com`을 등록합니다.
- 로그인 상태와 기기에 저장한 학습 기록은 도메인별로 분리됩니다. 회원 데이터베이스는 동일하게 유지합니다.

## 개발과 확인

Vercel에서는 기본 경로가 `/yata`입니다. 로컬과 독립 브라우저 검사는 기본값이 `/`입니다. 링크와 라우터에는 사이트 내부 경로를 그대로 넘깁니다. 브라우저가 직접 요청하는 이미지, 문제은행, PDF, 주소 변경에는 `sitePath`를 사용합니다. 서버에서 파일을 읽을 때는 접두사를 붙이지 않습니다.

1. `npm run check`와 `npm run test:browser`를 실행합니다.
2. 별도로 `YATA_BASE_PATH=/yata`를 설정하고 `npm run build` 후 같은 설정으로 `npm start -- --hostname 127.0.0.1 --port 3041`을 실행합니다.
3. 다른 터미널에서 `node tests/browser/mount.cjs`를 실행합니다. WebKit은 `YATA_WEBKIT=1`, 공개 사이트 점검은 `YATA_MOUNT_LIVE=1`을 추가합니다. 외부 영상 플레이어는 모의 응답을 사용합니다.
4. 이전 주소의 이동을 적용하기 전에 위드그룹의 첫 화면과 야타 연결, 하위 경로 새로고침, 지도 검색, 책갈피, PDF, 영상 구간 응답을 확인합니다. 이전 필기자료에 인쇄된 QR 코드도 계속 열려야 합니다.
5. 연결에 문제가 있으면 이전 주소의 이동 규칙부터 복구한 뒤 홈페이지와 야타에서 문제가 발생한 배포만 복구합니다.
