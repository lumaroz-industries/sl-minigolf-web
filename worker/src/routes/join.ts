// POST /api/join: a player asks to be added to the website. Their details and
// photo are emailed (photo attached) to the association, via Resend.

import type { Env } from "../index";
import { JoinFields, JoinSubmission, MIN_FILL_MS_JOIN, joinErrors } from "./join-shared";
import { clientIp } from "../http";

const MAX_BODY = 1_800_000;
const WINDOW = 10 * 60_000;
const MAX_PER_WINDOW = 3;
const LEVEL = { state: "State (Maharashtra)", national: "National (India)", international: "International" } as const;

const reply = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function join(req: Request, env: Env, path: string): Promise<Response | null> {
  if (path !== "/api/join" || req.method !== "POST") return null;
  if (!env.RESEND_API_KEY || !env.CONTACT_TO_EMAIL) return reply(503, { ok: false, message: "Requests can't be sent right now. Please message us on Instagram instead." });
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return reply(403, { ok: false, message: "This request was not accepted." });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return reply(413, { ok: false, message: "The photo is too large. Please choose a smaller one." });

  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return reply(413, { ok: false, message: "The photo is too large. Please choose a smaller one." });
    body = JSON.parse(raw);
  } catch {
    return reply(400, { ok: false, message: "The form could not be read. Please try again." });
  }
  const fields = JoinFields.safeParse(body);
  if (!fields.success) return reply(422, { ok: false, error: "validation", fields: joinErrors(fields.error) });
  const sub = JoinSubmission.safeParse(body);
  if (!sub.success || Date.now() - sub.data.startedAt < MIN_FILL_MS_JOIN) return reply(200, { ok: true }); // likely a bot: nothing sent

  const key = `join:${clientIp(req)}`;
  const now = Date.now();
  const row = await env.DB.prepare(
    `insert into login_attempts (key, count, window_start) values (?1, 1, ?2)
     on conflict(key) do update set count = case when ?2 - window_start > ?3 then 1 else count + 1 end,
       window_start = case when ?2 - window_start > ?3 then ?2 else window_start end
     returning count`,
  ).bind(key, now, WINDOW).first<{ count: number }>();
  if (row && row.count > MAX_PER_WINDOW) return reply(429, { ok: false, message: "You've sent a few requests already. Please wait a few minutes." });

  const f = fields.data;
  const [, mime, b64] = f.photo.match(/^data:(image\/[a-z]+);base64,(.*)$/)!;
  const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  const ig = f.instagram ? f.instagram.replace(/^@/, "") : "";
  const rows: Array<[string, string]> = [
    ["Name", f.name],
    ["District", f.district],
    ["Level", LEVEL[f.level]],
    ["Category", f.gender === "female" ? "Women" : f.gender === "male" ? "Men" : "—"],
    ["Medals", `${f.gold} gold · ${f.silver} silver · ${f.bronze} bronze (${f.gold + f.silver + f.bronze} total)`],
    ["Phone", f.phone || "—"],
    ["Instagram", ig ? `@${ig}` : "—"],
    ["Email", f.email || "—"],
  ];
  const text = [...rows.map(([k, v]) => `${k}: ${v}`), "", "Achievements:", f.achievements || "—", "", "Photo attached. Consent to show the photo and details: yes.", "— Sent from the website (Get added to the website)"].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0b1210">
    <p style="margin:0 0 4px;color:#00a86b;font-size:12px;letter-spacing:.12em;text-transform:uppercase">Player request · Get added to the website</p>
    <h2 style="margin:0 0 16px;font-size:20px">${esc(f.name)}</h2>
    <table style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#6f7a75">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`).join("")}</table>
    <p style="margin:16px 0 4px;color:#6f7a75">Achievements</p>
    <div style="white-space:pre-wrap;padding:12px 16px;border-left:3px solid #00a86b;background:#f3f6f5">${esc(f.achievements || "—")}</div>
    <p style="margin:16px 0 0;color:#6f7a75;font-size:12px">Photo attached. They agreed that their photo and details may be shown on the website.${ig ? ` Instagram: <a href="https://instagram.com/${esc(ig)}">@${esc(ig)}</a>` : ""}</p></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.CONTACT_FROM_EMAIL || "SL Mini Golf Association <onboarding@resend.dev>",
        to: [env.CONTACT_TO_EMAIL],
        ...(f.email ? { reply_to: f.email } : {}),
        subject: `Player request: ${f.name} (${f.district}, ${LEVEL[f.level]})`,
        text,
        html,
        attachments: [{ filename: `${f.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${ext}`, content: b64 }],
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
  } catch (err) {
    console.error("Join request failed:", err);
    return reply(502, { ok: false, message: "Your request could not be sent right now. Please try again, or message us on Instagram." });
  }
  return reply(200, { ok: true });
}
