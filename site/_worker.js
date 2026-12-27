// 청첩장을 github 주소가 보이지 않는 jaejun-yourim.pages.dev 로 보여 줍니다.
// 내용은 wedding-invitation 저장소에 올라간 것을 그대로 가져오므로, 청첩장을 고쳐도 여기를 다시 올릴 필요가 없습니다.
const HOME = 'https://cj323600-maker.github.io/wedding-invitation/';

export default {
  async fetch(req, env) {
    const url = new URL(req.url), from = new URL('.' + url.pathname, env.SRC || HOME);
    // 올릴 때마다 생기는 임시 주소(앞에 글자와 점이 붙음)로 들어오면 원래 주소로 보냄
    const real = url.hostname.match(/^[a-z0-9-]+\.(jaejun-yourim(?:-[a-z0-9]+)?\.pages\.dev)$/);
    if (real) return Response.redirect('https://' + real[1] + url.pathname + url.search, 302);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
    if (/%2f|%5c/i.test(url.pathname)) return new Response(null, { status: 404 });
    const ask = {}, tag = req.headers.get('If-None-Match');
    if (tag) ask['If-None-Match'] = tag;
    let r;
    try { r = await fetch(from, { method: req.method, headers: ask }); } catch (e) { console.error(e); }
    // 가져오지 못하면 원래 주소로 보내, 하객이 빈 화면을 보지 않게 함
    if (!r || r.status >= 500 || r.status === 403 || r.status === 429) return Response.redirect(new URL('.' + url.pathname, HOME) + url.search, 302);
    if (r.status >= 400) {
      // 주소 뒤에 글자가 잘못 붙어 없는 화면이 되면 청첩장으로 보냄. 사진 같은 파일이 없으면 빈 404만 보냄
      const page = url.pathname !== '/' && !/^\/\.well-known\/|\.[a-z0-9]{1,5}$/i.test(url.pathname);
      return page ? Response.redirect(url.origin + '/', 302) : new Response(null, { status: r.status });
    }
    const h = new Headers({ 'X-Content-Type-Options': 'nosniff' });
    for (const k of ['Content-Type', 'Cache-Control', 'ETag', 'Last-Modified']) if (r.headers.has(k)) h.set(k, r.headers.get(k));
    if (!r.ok || !/html|javascript/.test(h.get('Content-Type') || '')) return new Response(r.body, { status: r.status, headers: h });
    // 미리 보기, 링크 복사, 카카오톡 공유에 쓰는 주소를 지금 열린 주소로 바꿈
    return new Response((await r.text()).replace(/https:\/\/cj323600-maker\.github\.io\/wedding-invitation\/(\?\d+)?/g, url.origin + '/'), { headers: h });
  }
};
