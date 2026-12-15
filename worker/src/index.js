/*
 * The Cloudflare Worker in front of the app (docs/BACKEND_PLAN.md, "Why a Worker"). It forwards
 * rustymaglinte.com/aupaircentral/* to the Express server on Railway, proving itself with
 * PROXY_SECRET and passing on the visitor's address. Everything else on the domain is the
 * portfolio's, and goes to it untouched.
 *
 * env: ORIGIN_URL (https://…up.railway.app), PROXY_SECRET (a secret), MAINTENANCE ('on' to take
 * the app offline without removing the route, which would expose whatever is underneath).
 */
export const BASE = '/aupaircentral';

const MAINTENANCE_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Au Pair Central</title></head>
<body style="font-family: system-ui, sans-serif; max-width: 36rem; margin: 4rem auto; padding: 0 1rem; line-height: 1.5">
<h1>Back soon</h1>
<p>Au Pair Central is down for maintenance. Please try again in a little while.</p>
<p lang="fil">Ginagawa namin ang Au Pair Central ngayon. Subukan ulit maya-maya.</p>
</body></html>
`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // The route `rustymaglinte.com/aupaircentral*` also matches /aupaircentralX: that's the portfolio's.
    if (url.pathname !== BASE && !url.pathname.startsWith(`${BASE}/`)) return fetch(request);

    if (env.MAINTENANCE === 'on') {
      return new Response(MAINTENANCE_PAGE, {
        status: 503,
        headers: { 'content-type': 'text/html; charset=utf-8', 'retry-after': '600', 'cache-control': 'no-store' },
      });
    }

    // Only the path and query are taken from the request: the host is always ORIGIN_URL's.
    const target = new URL(env.ORIGIN_URL);
    target.pathname = url.pathname;
    target.search = url.search;

    const headers = new Headers(request.headers);
    // Whatever the visitor sent under these names is replaced. A missing address is sent empty,
    // and the server refuses it (fail closed).
    headers.set('X-APC-Proxy-Secret', env.PROXY_SECRET);
    headers.set('X-APC-Client-IP', request.headers.get('CF-Connecting-IP') ?? '');
    // The origin's own host name, not the portfolio's: Railway routes by it.
    headers.delete('Host');

    // manual: redirects and their cookies go back to the browser untouched.
    return fetch(new Request(target, {
      method: request.method,
      headers,
      body: request.body,
      redirect: 'manual',
      duplex: 'half',
    }));
  },
};
