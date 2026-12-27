# 결혼 준비 대시보드

주소: https://cj323600-maker.github.io/wedding-dashboard/ (관리탭: 주소 끝에 `#admin`)

- `index.html`: 청첩장 탭, 관리 탭(인원 집계, 회신 명단, 사진첩, 방명록, 계좌번호). 글꼴과 보내는 주소는 청첩장 저장소의 `fonts`, `config.js`를 함께 씁니다
- `worker/`: 참석 회신, 방명록, 사진첩 서버(Cloudflare Workers + D1, 이름 `wedding-rsvp`)
- `site/`: 청첩장을 깃허브 주소 대신 `jaejun-yourim.pages.dev`로 보여 주는 연결 프로그램(Cloudflare Pages). 청첩장 저장소를 고치면 이 주소에도 저절로 나옵니다

저장소가 공개이므로 비밀번호, 명단, 계좌번호를 올리지 않습니다. 전화번호는 신상 보호를 위해 서버에서도 받지 않습니다.

## 서버 올리기
Claude에 Cloudflare를 연결해 두면 Claude에게 올려 달라고 해도 됩니다. 직접 올릴 때는 Cloudflare에 로그인된 PC의 이 폴더에서 `git pull` 다음 `npm run up`(윈도에서 막히면 `npm.cmd run up`). 서버와 새 주소가 함께 올라갑니다. 두 번째부터는 이름이 이미 있다는 붉은 글(already exists)이 나오는데 정상이며, 끝에 `Deployment complete`가 나오면 다 된 것입니다. 필요한 표는 처음 쓸 때 저절로 만들어지고, 받은 회신과 방명록은 그대로 남습니다
보내는 주소는 https://jaejun-yourim.pages.dev/ 입니다. 맨 끝에 나오는 `글자.jaejun-yourim.pages.dev`는 임시 주소이니 보내지 않습니다. 주소를 바꾸게 되면 청첩장 `config.js`의 `link`, `index.html`의 `og:url`과 `og:image`, `share.js`의 `home`을 함께 고칩니다

## 사진첩
관리탭의 사진첩에서 여러 장을 한 번에 넣습니다(60장까지). 고른 사진은 보내기 전에 화면에서 긴 쪽 1600픽셀로 줄이기만 하고, 자르거나 보정하지 않습니다. 사진을 누르면 순서를 바꾸거나 지울 수 있습니다
넣은 사진은 청첩장을 여는 모든 사람에게 보입니다. 사진은 저장소가 아니라 서버(D1)에 들어가며, 지우면 서버에서 사라집니다. 이미 본 기기에는 최대 30일 동안 남아 있을 수 있습니다

비밀번호 변경: `npx wrangler secret put ADMIN_PW` (바꾸면 로그인되어 있던 화면은 모두 로그아웃됩니다)
