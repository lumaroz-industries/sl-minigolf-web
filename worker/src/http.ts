// Small HTTP helpers shared by the routes.

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const NO_STORE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export function json(data: unknown, status = 200, headers: HeadersInit = {}): Response {
  return Response.json(data, { status, headers: { ...NO_STORE, ...headers } });
}

export function fail(status: number, message: string, extra: Record<string, unknown> = {}): Response {
  return json({ ok: false, error: message, message, ...extra }, status);
}

/** Reads a JSON body, refusing bodies over `max` bytes. */
export async function body<T = Record<string, unknown>>(req: Request, max = 512 * 1024): Promise<T> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > max) throw new HttpError(413, "Request too large.");
  const text = await req.text();
  if (text.length > max) throw new HttpError(413, "Request too large.");
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value as T;
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}

export function str(v: unknown, field: string, max = 200): string {
  if (typeof v !== "string" || !v.trim() || v.length > max) throw new HttpError(400, `Invalid ${field}.`);
  return v.trim();
}

export function cookie(req: Request, name: string): string | null {
  const header = req.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

/**
 * Cross-site request protection for anything that changes data: the browser
 * must say the request comes from this same site. (Session cookies are also
 * SameSite=Strict.)
 */
export function assertSameOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin) throw new HttpError(403, "Cross-site request refused.");
}

export function clientIp(req: Request): string {
  return req.headers.get("cf-connecting-ip") ?? "unknown";
}

/** Today's date in India (YYYY-MM-DD). */
export function istDay(t = Date.now()): string {
  return new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10);
}
