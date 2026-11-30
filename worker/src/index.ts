// SL Mini Golf Association: the backend. Answers /api/* and /download;
// everything else is the pre-built website (static assets, free and unlimited).

import { HttpError, fail, json } from "./http";
import { account } from "./routes/account";
import { contentFile } from "./routes/files";
import { analytics } from "./routes/analytics";
import { adminContent } from "./admin/routes";
import { contact } from "./routes/contact";
import { join } from "./routes/join";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Optional: a GitHub token that may start the deploy workflow (rebuild on publish). */
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  /** Optional: contact form email (Resend). */
  RESEND_API_KEY?: string;
  CONTACT_TO_EMAIL?: string;
  CONTACT_FROM_EMAIL?: string;
}

/** The site's own 404 page. */
async function notFound(req: Request, env: Env): Promise<Response> {
  const page = await env.ASSETS.fetch(new Request(new URL("/404.html", req.url)));
  return new Response(page.ok ? page.body : "Not found", { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const path = new URL(req.url).pathname;
    // The Worker only sees other paths when no static file matched them.
    if (!path.startsWith("/api/") && !path.startsWith("/download")) return (await contentFile(req, env, path)) ?? notFound(req, env);
    try {
      if (path === "/api/health") {
        const db = await env.DB.prepare("select 1 as ok").first<{ ok: number }>();
        return json({ ok: true, db: db?.ok === 1 });
      }
      const res = (await account(req, env, path)) ?? (await adminContent(req, env, path, ctx)) ?? (await analytics(req, env, path)) ?? (await contact(req, env, path)) ?? (await join(req, env, path));
      return res ?? fail(404, "Not found.");
    } catch (err) {
      if (err instanceof HttpError) return fail(err.status, err.message);
      console.error(err);
      return fail(500, "Something went wrong on the server.");
    }
  },
} satisfies ExportedHandler<Env>;
