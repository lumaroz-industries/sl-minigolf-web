// SL Mini Golf Association: the backend. Answers /api/* and /download;
// everything else is the pre-built website (static assets, free and unlimited).

import { HttpError, fail, json } from "./http";
import { account } from "./routes/account";
import { content } from "./routes/content";
import { analytics } from "./routes/analytics";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (!path.startsWith("/api/") && !path.startsWith("/download")) return env.ASSETS.fetch(req);
    try {
      if (path === "/api/health") {
        const db = await env.DB.prepare("select 1 as ok").first<{ ok: number }>();
        return json({ ok: true, db: db?.ok === 1 });
      }
      const res = (await account(req, env, path)) ?? (await content(req, env, path)) ?? (await analytics(req, env, path));
      return res ?? fail(404, "Not found.");
    } catch (err) {
      if (err instanceof HttpError) return fail(err.status, err.message);
      console.error(err);
      return fail(500, "Something went wrong on the server.");
    }
  },
} satisfies ExportedHandler<Env>;
