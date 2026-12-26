# 결혼 준비 대시보드

주소: https://cj323600-maker.github.io/wedding-dashboard/ (관리탭: 주소 끝에 `#admin`)

- `index.html`: 청첩장 탭, 관리 탭(인원 집계, 회신 명단, 계좌번호 · 연락처)
- `worker/`: 참석 회신 서버(Cloudflare Workers + D1, 이름 `wedding-rsvp`)

저장소가 공개이므로 비밀번호, 명단, 번호를 올리지 않습니다.

## 서버 수정
`worker` 폴더에서 `wrangler deploy`
비밀번호 변경: `wrangler secret put ADMIN_PW` (바꾸면 로그인되어 있던 화면은 모두 로그아웃됩니다)
