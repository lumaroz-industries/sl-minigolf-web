// SL Mini Golf Association: the backend. Answers /api/* and /download;
// everything else is the pre-built website (static assets, free and unlimited).
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/api/health") {
      const db = await env.DB.prepare("select 1 as ok").first<{ ok: number }>();
      return Response.json({ ok: true, db: db?.ok === 1 });
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
