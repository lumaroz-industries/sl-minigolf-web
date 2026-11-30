"use client";

import { nameFrom } from "@/lib/admin/shared";

/** Browser helpers for the admin: API calls, photo shrinking, live check. */

export interface ApiResult {
  ok: boolean;
  message?: string;
  issues?: string[];
  [k: string]: unknown;
}

export async function api(method: string, url: string, body?: unknown): Promise<ApiResult> {
  try {
    const res = await fetch(url, {
      method,
      headers: body instanceof Blob ? { "Content-Type": body.type || "application/octet-stream" } : body ? { "Content-Type": "application/json" } : undefined,
      body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as ApiResult;
    if (res.status === 401 && !url.startsWith("/api/auth/")) {
      window.location.href = "/admin/login?expired=1";
    }
    return { ...data, ok: res.ok && data.ok !== false, message: data.message ?? (res.ok ? undefined : `Request failed (${res.status}).`) };
  } catch {
    return { ok: false, message: "No connection — check your internet and try again." };
  }
}

/** A canvas as WebP (the format every stored photo uses). */
export const canvasToWebp = (c: HTMLCanvasElement, quality = 0.86) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("Your browser could not save the image."))), "image/webp", quality));

async function openImage(file: Blob, name = "photo"): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`"${name}" can't be opened. Use a JPG, PNG or WebP photo (on iPhone, share it as "Most Compatible").`);
  }
}

/** Draws a photo at `width` px wide (never larger than it is). Drops metadata, including GPS location. */
function drawScaled(bitmap: ImageBitmap, width: number): HTMLCanvasElement {
  const scale = Math.min(1, width / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not process this photo.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Shrinks a canvas to at most `maxWidth` px wide (a copy; the original is untouched). */
function fit(c: HTMLCanvasElement, maxWidth: number): HTMLCanvasElement {
  if (c.width <= maxWidth) return c;
  const out = document.createElement("canvas");
  out.width = maxWidth;
  out.height = Math.round((c.height * maxWidth) / c.width);
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c, 0, 0, out.width, out.height);
  return out;
}

/** Uploads a finished image (e.g. a card photo or cut-out) as one WebP, at most 1600 px wide. */
export async function uploadCanvas(collection: "updates" | "articles" | "players" | "officials", slug: string, canvas: HTMLCanvasElement, name: string) {
  const c = fit(canvas, 1600);
  const blob = await canvasToWebp(c, 0.86);
  if (blob.size > 3.8 * 1024 * 1024) return { ok: false, message: "This image is too large." } as ApiResult;
  const q = new URLSearchParams({ collection, slug, name, width: String(c.width), height: String(c.height) });
  return api("POST", `/api/admin/upload?${q}`, blob);
}

const GALLERY_WIDTHS = [480, 960, 1600, 2400];

async function sha1Hex(data: ArrayBuffer) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-1", data))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Prepares and uploads a photo. Updates, articles, players and officials get
 * one WebP (max 1600 px). Gallery photos get every size the website uses
 * (480/960/1600/2400 px) and a tiny blurred placeholder, as before.
 */
export async function uploadPhoto(collection: "updates" | "articles" | "gallery" | "players" | "officials", slug: string, file: File, name: string, maxWidth: number): Promise<ApiResult> {
  try {
    const bitmap = await openImage(file, file.name);
    try {
      if (collection !== "gallery") return await uploadCanvas(collection, slug, drawScaled(bitmap, Math.min(maxWidth, 1600)), name);
      const id = nameFrom(name);
      const max = Math.min(bitmap.width, GALLERY_WIDTHS[GALLERY_WIDTHS.length - 1]);
      const widths = [...new Set([...GALLERY_WIDTHS.filter((w) => w < max), max])];
      const blobs: Array<{ path: string; blob: string }> = [];
      for (const w of widths) {
        const webp = await canvasToWebp(drawScaled(bitmap, w), 0.8);
        const q = new URLSearchParams({ collection: "gallery", slug, id, w: String(w) });
        const r = await api("POST", `/api/admin/upload?${q}`, webp);
        if (!r.ok) return r;
        blobs.push({ path: r.path as string, blob: r.blob as string });
      }
      const tiny = await canvasToWebp(drawScaled(bitmap, 24), 0.4);
      const blur = await new Promise<string>((res) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result));
        fr.readAsDataURL(tiny);
      });
      const entry = { id, width: max, height: Math.round((bitmap.height * max) / bitmap.width), widths, blur, hash: (await sha1Hex(await file.arrayBuffer())).slice(0, 16) };
      return { ok: true, file: name, entry, blobs };
    } finally {
      bitmap.close();
    }
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/** The album's link preview: cover first, then the next three, as a 1200×630 JPEG collage. Each photo: URLs to try in order. */
export async function uploadAlbumPreview(sources: string[][]): Promise<ApiResult> {
  const W = 1200, H = 630;
  const n = Math.min(4, sources.length);
  const tiles =
    n === 1 ? [{ x: 0, y: 0, w: W, h: H }]
      : n === 2 ? [{ x: 0, y: 0, w: 600, h: H }, { x: 600, y: 0, w: 600, h: H }]
        : n === 3 ? [{ x: 0, y: 0, w: 700, h: H }, { x: 700, y: 0, w: 500, h: 315 }, { x: 700, y: 315, w: 500, h: 315 }]
          : [{ x: 0, y: 0, w: 700, h: H }, { x: 700, y: 0, w: 500, h: 315 }, { x: 700, y: 315, w: 250, h: 315 }, { x: 950, y: 315, w: 250, h: 315 }];
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#050807";
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingQuality = "high";
  for (let i = 0; i < n; i++) {
    let img: HTMLImageElement | null = null;
    for (const src of sources[i].filter(Boolean)) {
      const candidate = new Image();
      candidate.src = src;
      try {
        await candidate.decode();
        img = candidate;
        break;
      } catch {}
    }
    if (!img) return { ok: false, message: "Could not build the link preview — please try again." };
    const t = tiles[i];
    const w = t.w - 4, h = t.h - 4;
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / s, sh = h / s;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, t.x + 2, t.y + 2, w, h);
  }
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
  if (!blob) return { ok: false, message: "Could not build the link preview." };
  return api("POST", "/api/admin/upload?collection=gallery-og", blob);
}

/** Waits until the live site was rebuilt with commit number `commit` or newer. Resolves false after ~8 minutes. */
export async function waitUntilLive(commit: string, onTick?: (seconds: number) => void): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < 8 * 60_000) {
    await new Promise((r) => setTimeout(r, 10_000));
    onTick?.(Math.round((Date.now() - start) / 1000));
    const r = await api("GET", "/api/admin/status");
    if (r.ok && typeof r.commit === "string" && Number(r.commit) >= Number(commit)) return true;
    if (r.ok && r.autoBuild === false) return false; // automatic publishing isn't set up
  }
  return false;
}

export const todayInIndia = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
