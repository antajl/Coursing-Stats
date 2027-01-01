// Thin zero-cron compatibility forwarder for legacy clients (Chrome Web Store v1.2.x, bookmarks).
// All tracker logic, KV sync, privacy policy, and cron polling live in `coursing-stats-bot`.

const DEFAULT_UPSTREAM = 'https://coursing-stats-bot.antajltube.workers.dev';

interface ServiceBinding {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

interface ProxyEnv {
  UPSTREAM_ORIGIN?: string;
  MAIN_BOT?: ServiceBinding;
}

export default {
  async fetch(request: Request, env: ProxyEnv = {}): Promise<Response> {
    const url = new URL(request.url);
    const upstreamOrigin = (env.UPSTREAM_ORIGIN || DEFAULT_UPSTREAM).replace(/\/+$/, '');

    if (url.pathname === '/health') {
      return new Response(
        JSON.stringify({
          status: 'ok',
          worker: 'coursing-stats-tracker-bot',
          mode: 'proxy',
          upstream: upstreamOrigin,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }

    if (
      url.pathname === '/privacy' ||
      url.pathname === '/privacy/' ||
      url.pathname.startsWith('/api/')
    ) {
      const targetUrl = `${upstreamOrigin}${url.pathname}${url.search}`;
      const forwarded = new Request(targetUrl, request);
      return env.MAIN_BOT ? env.MAIN_BOT.fetch(forwarded) : fetch(forwarded);
    }

    return new Response('RKF Tracker compatibility proxy is running', { status: 200 });
  },
};
