// 청첩장 참석 회신, 방명록 서버 (Cloudflare Workers + D1)
// 비밀값은 이 코드에 적지 않고 Cloudflare에만 둡니다: ADMIN_PW(관리 비밀번호), SESSION_KEY(로그인 확인용 무작위 값)
const MAX_RSVP = 3000;            // 장난 회신으로 저장소가 넘치지 않도록 제한
const MAX_BOOK = 1000;            // 방명록도 같은 이유로 제한
const LOGIN_TRIES = 5;            // 이만큼 틀리면
const LOGIN_LOCK = 15 * 60e3;     // 15분 동안 잠금
const LOGIN_DAY = 300;            // 여러 곳에서 나눠 맞혀 보는 경우까지 막는 하루 전체 한도
const SESSION = 12 * 3600e3;      // 로그인 유지 시간

const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function sign(env, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_KEY + '|' + env.ADMIN_PW), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
// 두 값을 서명한 뒤 비교해, 걸린 시간으로 값을 짐작하지 못하게 함
const same = async (env, a, b) => (await sign(env, 'cmp|' + a)) === (await sign(env, 'cmp|' + b));

// 접속 주소는 그대로 저장하지 않고 서명값으로 바꿔 횟수만 셈. IPv6는 한 회선(/64) 단위로 묶음
async function who(req, env) {
  let ip = req.headers.get('CF-Connecting-IP') || 'local';
  if (ip.includes(':')) {
    const [h, t] = ip.split('::'), a = h ? h.split(':') : [], z = t ? t.split(':') : [];
    ip = (t === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - z.length)).fill('0'), ...z]).slice(0, 4).map(x => parseInt(x, 16) || 0).join(':');
  }
  return (await sign(env, 'ip|' + ip)).slice(0, 24);
}
// 먼저 세고 나서 검사하므로 동시에 여러 번 보내도 한도를 넘지 못함
async function hit(env, k, span) {
  const now = Date.now();
  return env.DB.prepare(`INSERT INTO hits VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET
    n = CASE WHEN until < ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END RETURNING n, until`)
    .bind(k, now + span, now).first();
}

const ID = /^[a-z0-9]{8,40}$/, tidy = v => String(v || '').replace(/\s+/g, ' ').trim();
function check(d) {
  if (!d || typeof d !== 'object') return null;
  const name = tidy(d.name), yes = d.go === '참석';
  const int = (v, min) => Number.isInteger(v) && v >= min && v <= 20;
  if (!ID.test(String(d.id || ''))) return null;
  if (!['신랑측', '신부측'].includes(d.side) || !['참석', '불참'].includes(d.go)) return null;
  if (!name || name.length > 20 || /[\u0000-\u001f]/.test(name)) return null;
  if (yes && (!int(d.adult, 1) || !int(d.child, 0) || !['식사함', '식사 안 함'].includes(d.meal))) return null;
  return [String(d.id), Date.now(), d.side, name, d.go, yes ? d.meal : '-', yes ? d.adult : 0, yes ? d.child : 0];
}
// 방명록 글: 줄바꿈은 살리고 빈 줄은 하나까지만
function note(d) {
  const name = tidy(d?.name), text = String(d?.text || '').replace(/\t/g, ' ').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!ID.test(String(d?.id || '')) || !name || name.length > 20 || !text || text.length > 200 || /[\u0000-\u0009\u000b-\u001f]/.test(name + text)) return null;
  return [String(d.id), Date.now(), name, text];
}
// 방명록 표는 처음 쓸 때 만듦. 서버를 올리기만 하면 되고 따로 할 일이 없도록
let made = false;
async function book(env) {
  if (!made) { await env.DB.prepare('CREATE TABLE IF NOT EXISTS book (id TEXT PRIMARY KEY, at INTEGER NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL)').run(); made = true; }
  return env.DB;
}
const bump = env => env.DB.prepare(`UPDATE meta SET v = v + 1 WHERE k = 'ver'`);

async function route(req, env, path) {
  const body = async () => {
    const t = await req.text();
    if (t.length > 8000) return null;
    try { return JSON.parse(t); } catch { return null; }
  };
  const at = `${req.method} ${path}`;

  // ── 하객용 ──
  if (at === 'GET /info') { // 계좌번호가 적힌 분만 내보냄. 전화번호와 하객 회신은 절대 내보내지 않음
    const r = await env.DB.prepare(`SELECT side, role, name, bank, account FROM people WHERE account <> '' ORDER BY ord`).all();
    let notes; // 방명록에 문제가 있어도 계좌번호는 나오게 함
    try { notes = (await (await book(env)).prepare('SELECT name, text FROM book ORDER BY at DESC, rowid DESC LIMIT 300').all()).results; } catch (e) { console.error(e); }
    return [200, { people: r.results, book: notes }];
  }
  if (at === 'POST /rsvp') {
    const v = check(await body());
    if (!v) return [400, { ok: false }];
    if ((await hit(env, 'r:' + await who(req, env), 10 * 60e3)).n > 60) return [429, { ok: false }];
    const [r] = await env.DB.batch([
      env.DB.prepare(`INSERT OR IGNORE INTO rsvp SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM rsvp) < ${MAX_RSVP}`).bind(...v),
      bump(env)
    ]);
    if (r.meta.changes) return [200, { ok: true }];
    const old = await env.DB.prepare('SELECT 1 FROM rsvp WHERE id = ?').bind(v[0]).first(); // 다시 보낸 회신이면 이미 저장됨
    return old ? [200, { ok: true }] : [503, { ok: false }];
  }

  if (at === 'POST /guestbook') {
    const v = note(await body());
    if (!v) return [400, { ok: false }];
    if ((await hit(env, 'g:' + await who(req, env), 10 * 60e3)).n > 60) return [429, { ok: false }];
    const [r] = await (await book(env)).batch([
      env.DB.prepare(`INSERT OR IGNORE INTO book SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM book) < ${MAX_BOOK}`).bind(...v), bump(env)]);
    if (r.meta.changes) return [200, { ok: true }];
    const old = await env.DB.prepare('SELECT 1 FROM book WHERE id = ?').bind(v[0]).first(); // 다시 보낸 글이면 이미 저장됨
    return old ? [200, { ok: true }] : [503, { ok: false }];
  }

  // ── 관리탭 ──
  if (at === 'POST /admin/login') {
    const d = await body(), k = 'l:' + await who(req, env);
    const mine = await hit(env, k, LOGIN_LOCK);
    if (mine.n > LOGIN_TRIES) return [429, { ok: false, wait: Math.ceil((mine.until - Date.now()) / 60e3) }];
    const day = await env.DB.prepare(`SELECT n FROM hits WHERE k = 'l:all' AND until > ?`).bind(Date.now()).first();
    if (day && day.n >= LOGIN_DAY) return [429, { ok: false, wait: 60 }];
    if (!await same(env, String(d?.pw ?? ''), env.ADMIN_PW)) {
      await hit(env, 'l:all', 24 * 3600e3);
      return [401, { ok: false, left: LOGIN_TRIES - mine.n }];
    }
    await env.DB.prepare('DELETE FROM hits WHERE k = ?1 OR until < ?2').bind(k, Date.now()).run();
    const exp = Date.now() + SESSION;
    return [200, { ok: true, token: `${exp}.${await sign(env, 'admin|' + exp)}` }];
  }
  if (path.startsWith('/admin/')) {
    const [exp, sig] = (req.headers.get('Authorization') || '').replace(/^Bearer /, '').split('.');
    if (!(+exp > Date.now()) || sig !== await sign(env, 'admin|' + exp)) return [401, { ok: false }];
    if (at === 'GET /admin/data') {
      const ver = await env.DB.prepare(`SELECT v FROM meta WHERE k = 'ver'`).first('v');
      if (String(ver) === new URL(req.url).searchParams.get('v')) return [200, { ver }]; // 바뀐 것이 없으면 짧게 답함
      const [list, people, notes] = await (await book(env)).batch([env.DB.prepare('SELECT * FROM rsvp ORDER BY at DESC'),
        env.DB.prepare('SELECT ord, side, role, name, bank, account FROM people ORDER BY ord'), env.DB.prepare('SELECT * FROM book ORDER BY at DESC, rowid DESC')]);
      return [200, { ver, list: list.results, people: people.results, book: notes.results, edit: true }]; // edit: 화면이 수정 버튼을 보여도 되는지 확인하는 표시
    }
    if (at === 'POST /admin/delete' || at === 'POST /admin/book-delete') {
      const d = await body(), from = at.endsWith('book-delete') ? 'book' : 'rsvp';
      const [r] = await (await book(env)).batch([env.DB.prepare(`DELETE FROM ${from} WHERE id = ?`).bind(String(d?.id || '')), bump(env)]);
      return [200, { ok: r.meta.changes === 1 }];
    }
    if (at === 'POST /admin/edit') { // 접수시각은 그대로 두고 내용만 고침
      const v = check(await body());
      if (!v) return [400, { ok: false }];
      const [id, , ...rest] = v;
      const [r] = await env.DB.batch([env.DB.prepare('UPDATE rsvp SET side=?, name=?, go=?, meal=?, adult=?, child=? WHERE id=?').bind(...rest, id), bump(env)]);
      return [200, { ok: r.meta.changes === 1 }];
    }
    if (at === 'POST /admin/people') {
      const d = await body(), L = Array.isArray(d?.people) ? d.people : [];
      const rows = L.map(p => [String(p.bank || '').trim(), String(p.account || '').trim(), +p.ord]);
      if (!rows.length || rows.length > 6 || rows.some(([b, a, o]) => b.length > 20 || !/^[\d -]{0,30}$/.test(a) || !(o >= 1 && o <= 6) || (a && !b))) return [400, { ok: false }];
      // 전화번호는 더 이상 받지 않으며, 예전에 적은 번호가 남아 있으면 저장할 때 지움
      await env.DB.batch([...rows.map(r => env.DB.prepare(`UPDATE people SET bank=?, account=?, phone='' WHERE ord=?`).bind(...r)), bump(env)]);
      return [200, { ok: true }];
    }
  }
  return [404, { ok: false }];
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
    if (env.ORIGINS.split(',').includes(origin)) Object.assign(h, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    // 비밀값이 빠진 채 게시되면 빈 비밀번호로 열리지 않도록 모두 거절
    if (!env.ADMIN_PW || !env.SESSION_KEY) return new Response('{"ok":false}', { status: 503, headers: h });
    try {
      const [status, data] = await route(req, env, new URL(req.url).pathname);
      return new Response(JSON.stringify(data), { status, headers: h });
    } catch (e) {
      console.error(e);
      return new Response('{"ok":false}', { status: 500, headers: h });
    }
  }
};
