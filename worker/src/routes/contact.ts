// POST /api/contact: the website's contact form, emailed through Resend's free
// tier. Needs the RESEND_API_KEY and CONTACT_TO_EMAIL secrets; without them it
// answers "not accepting messages yet" (the site never pretends it was sent).

import type { Env } from "../index";
import { ContactFields, ContactSubmission, MIN_FILL_MS, fieldErrors, type ContactResponse } from "@/lib/contact/schema";
import { clientIp } from "../http";

const MAX_BODY = 20_000;
const WINDOW = 10 * 60_000;
const MAX_PER_WINDOW = 5;

const reply = (status: number, body: ContactResponse, headers: HeadersInit = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

export async function contact(req: Request, env: Env, path: string): Promise<Response | null> {
  if (path !== "/api/contact") return null;
  const configured = !!env.RESEND_API_KEY && !!env.CONTACT_TO_EMAIL;
  if (req.method === "GET") return Response.json({ configured }, { headers: { "Cache-Control": "no-store" } });
  if (req.method !== "POST") return null;
  if (!configured) return reply(503, { ok: false, error: "unavailable", message: "The contact form is not accepting messages yet." });

  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return reply(403, { ok: false, error: "rejected", message: "This request was not accepted." });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return reply(413, { ok: false, error: "bad_request", message: "That message is too large to send." });
  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return reply(413, { ok: false, error: "bad_request", message: "That message is too large to send." });
    body = JSON.parse(raw);
  } catch {
    return reply(400, { ok: false, error: "bad_request", message: "The form could not be read. Please try again." });
  }
  const fields = ContactFields.safeParse(body);
  if (!fields.success) return reply(422, { ok: false, error: "validation", fields: fieldErrors(fields.error) });
  // Spam signals (honeypot, too fast): a normal-looking success, nothing sent.
  const sub = ContactSubmission.safeParse(body);
  if (!sub.success || Date.now() - sub.data.startedAt < MIN_FILL_MS) return reply(200, { ok: true });

  // At most 5 messages per 10 minutes from one address.
  const key = `contact:${clientIp(req)}`;
  const now = Date.now();
  const row = await env.DB.prepare(
    `insert into login_attempts (key, count, window_start) values (?1, 1, ?2)
     on conflict(key) do update set count = case when ?2 - window_start > ?3 then 1 else count + 1 end,
       window_start = case when ?2 - window_start > ?3 then ?2 else window_start end
     returning count, window_start`,
  ).bind(key, now, WINDOW).first<{ count: number; window_start: number }>();
  if (row && row.count > MAX_PER_WINDOW) {
    return reply(429, { ok: false, error: "rate_limited", message: "You have sent several messages in a short time. Please wait a few minutes and try again." }, { "Retry-After": String(Math.ceil((WINDOW - (now - row.window_start)) / 1000)) });
  }

  const f = fields.data;
  const subject = `Website message: ${oneLine(f.subject)}`;
  const text = [`From: ${oneLine(f.name)} <${f.email}>`, `Subject: ${oneLine(f.subject)}`, "", f.message, "", "— Sent from the SL Mini Golf Association website contact form"].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0b1210">
      <p style="margin:0 0 4px;color:#00a86b;font-size:12px;letter-spacing:.12em;text-transform:uppercase">Website contact form</p>
      <h2 style="margin:0 0 16px;font-size:20px">${esc(oneLine(f.subject))}</h2>
      <p style="margin:0 0 16px"><strong>${esc(oneLine(f.name))}</strong> &lt;${esc(f.email)}&gt;</p>
      <div style="white-space:pre-wrap;padding:16px;border-left:3px solid #00a86b;background:#f3f6f5">${esc(f.message)}</div>
      <p style="margin:16px 0 0;color:#6f7a75;font-size:12px">Reply to this email to answer ${esc(oneLine(f.name))} directly.</p></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.CONTACT_FROM_EMAIL || "SL Mini Golf Association <onboarding@resend.dev>", to: [env.CONTACT_TO_EMAIL], reply_to: f.email, subject, text, html }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
  } catch (err) {
    console.error("Contact delivery failed:", err);
    return reply(502, { ok: false, error: "delivery_failed", message: "Your message could not be delivered right now. Please try again in a little while." });
  }
  return reply(200, { ok: true });
}
