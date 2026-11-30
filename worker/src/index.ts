// SL Mini Golf Association: the backend. Answers /api/* and /download;
// everything else is the pre-built website (static assets, free and unlimited).
export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  ASSETS: Fetcher;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/api/health") {
      const db = await env.DB.prepare("select 1 as ok").first<{ ok: number }>();
      const files = await env.FILES.list({ limit: 1 });
      return Response.json({ ok: true, db: db?.ok === 1, files: Array.isArray(files.objects) });
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
