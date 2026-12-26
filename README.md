# 결혼 준비 대시보드

주소: https://cj323600-maker.github.io/wedding-dashboard/ (관리탭: 주소 끝에 `#admin`)

- `index.html`: 청첩장 탭, 관리 탭(인원 집계, 회신 명단, 방명록, 계좌번호). 글꼴과 보내는 주소는 청첩장 저장소의 `fonts`, `config.js`를 함께 씁니다
- `worker/`: 참석 회신, 방명록 서버(Cloudflare Workers + D1, 이름 `wedding-rsvp`)

저장소가 공개이므로 비밀번호, 명단, 계좌번호를 올리지 않습니다. 전화번호는 신상 보호를 위해 서버에서도 받지 않습니다.

## 서버 수정
`worker` 폴더에서 `npx wrangler deploy`. 방명록은 이 서버가 올라가면 청첩장에 나타나며, 필요한 표는 처음 쓸 때 저절로 만들어집니다
비밀번호 변경: `npx wrangler secret put ADMIN_PW` (바꾸면 로그인되어 있던 화면은 모두 로그아웃됩니다)
