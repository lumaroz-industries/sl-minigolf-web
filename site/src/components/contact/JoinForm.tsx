"use client";

import { useId, useRef, useState } from "react";
import { JoinFields, joinErrors, type JoinField } from "@/lib/contact/join";
import styles from "./ContactForm.module.css";
import j from "./JoinForm.module.css";

type Values = { name: string; district: string; level: "" | "state" | "national" | "international"; gender: "" | "female" | "male"; gold: string; silver: string; bronze: string; achievements: string; phone: string; instagram: string; email: string };
const EMPTY: Values = { name: "", district: "", level: "", gender: "", gold: "0", silver: "0", bronze: "0", achievements: "", phone: "", instagram: "", email: "" };

/** Resizes the chosen photo in the browser (max 1200 px, JPEG): small and quick to send, no hidden metadata. */
async function photoToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * scale);
  c.height = Math.round(bitmap.height * scale);
  c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  return c.toDataURL("image/jpeg", 0.86);
}

/**
 * "Get added to the website": a player sends their details, medal counts, a
 * way to reach them and a photo. Emailed to the association (photo attached).
 */
export function JoinForm({ dmUrl }: { dmUrl?: string }) {
  const id = useId();
  const started = useRef(Date.now());
  const [v, setV] = useState<Values>(EMPTY);
  const [photo, setPhoto] = useState<string>("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<JoinField, string>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((x) => ({ ...x, [k]: e.target.value }));

  async function pick(file?: File) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return setErrors((x) => ({ ...x, photo: "Choose a photo (JPG, PNG or WebP)." }));
    try {
      setPhoto(await photoToDataUrl(file));
      setErrors((x) => ({ ...x, photo: undefined }));
    } catch {
      setErrors((x) => ({ ...x, photo: "This photo can't be opened. Try a JPG or PNG." }));
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const data = { ...v, level: v.level || undefined, gender: v.gender || undefined, photo, consent };
    const check = JoinFields.safeParse(data);
    if (!check.success) {
      setErrors(joinErrors(check.error));
      setMessage("Please fix the highlighted fields.");
      return;
    }
    setErrors({});
    setStatus("sending");
    setMessage("");
    try {
      const res = await fetch("/api/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, startedAt: started.current }) });
      const r = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; fields?: Partial<Record<JoinField, string>> };
      if (res.ok && r.ok) return setStatus("sent");
      if (r.fields) setErrors(r.fields);
      setStatus("error");
      setMessage(r.message ?? "Something went wrong. Please try again.");
    } catch {
      setStatus("error");
      setMessage("No connection. Check your internet and try again.");
    }
  }

  if (status === "sent") {
    return (
      <div className={styles.card}>
        <div className={styles.success} role="status">
          <div className={styles.putt} aria-hidden="true">
            <span className={styles.cup} />
            <span className={styles.ball} />
          </div>
          <h2 className={styles.heading}>Request sent</h2>
          <p className={styles.successBody}>Thank you, {v.name.split(" ")[0]}. We&apos;ll check your details and add you to the website. If we need anything else, we&apos;ll reach you the way you gave us.</p>
        </div>
      </div>
    );
  }

  const err = (k: JoinField) => (errors[k] ? <p className={styles.error}>{errors[k]}</p> : null);
  const fid = (k: string) => `${id}-${k}`;

  return (
    <form className={`${styles.card} ${j.form}`} onSubmit={submit} noValidate>
      <h2 className={styles.heading}>Get added to the website</h2>
      <p className={j.lede}>Play mini golf in Maharashtra? Send us your details and a photo, and we&apos;ll add your player card.</p>

      {/* Photo */}
      <div className={j.photoRow}>
        <label className={j.photo} htmlFor={fid("photo")} data-has={photo ? "" : undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img src={photo} alt="Your photo" /> : <span>Add a photo</span>}
        </label>
        <div className={j.photoText}>
          <b>Your photo</b>
          <span>A clear portrait, head and shoulders, in your team or tournament kit if you have one.</span>
          <input id={fid("photo")} className={j.file} type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />
          <label htmlFor={fid("photo")} className={j.pick}>
            {photo ? "Change photo" : "Choose photo"}
          </label>
          {err("photo")}
        </div>
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={fid("name")}>
            Full name<span className={styles.required}>*</span>
          </label>
          <input id={fid("name")} className={styles.input} value={v.name} onChange={set("name")} autoComplete="name" aria-invalid={!!errors.name || undefined} />
          {err("name")}
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={fid("district")}>
            District<span className={styles.required}>*</span>
          </label>
          <input id={fid("district")} className={styles.input} value={v.district} onChange={set("district")} placeholder="e.g. Nagpur" aria-invalid={!!errors.district || undefined} />
          {err("district")}
        </div>
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={fid("level")}>
            Highest level played<span className={styles.required}>*</span>
          </label>
          <select id={fid("level")} className={styles.input} value={v.level} onChange={set("level")} aria-invalid={!!errors.level || undefined}>
            <option value="">Choose…</option>
            <option value="state">State (Maharashtra)</option>
            <option value="national">National (India)</option>
            <option value="international">International</option>
          </select>
          {err("level")}
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={fid("gender")}>
            Category
          </label>
          <select id={fid("gender")} className={styles.input} value={v.gender} onChange={set("gender")}>
            <option value="">Choose…</option>
            <option value="female">Women</option>
            <option value="male">Men</option>
          </select>
        </div>
      </div>

      <fieldset className={j.medals}>
        <legend className={styles.label}>Medals won</legend>
        {(["gold", "silver", "bronze"] as const).map((m) => (
          <label key={m} className={j.medal} data-m={m}>
            <span>{m[0].toUpperCase() + m.slice(1)}</span>
            <input type="number" inputMode="numeric" min={0} max={999} className={styles.input} value={v[m]} onChange={set(m)} />
          </label>
        ))}
        {(errors.gold || errors.silver || errors.bronze) && <p className={styles.error}>{errors.gold ?? errors.silver ?? errors.bronze}</p>}
      </fieldset>

      <div className={styles.field}>
        <label className={styles.label} htmlFor={fid("ach")}>
          Tournaments &amp; results
        </label>
        <textarea id={fid("ach")} className={styles.input} rows={4} value={v.achievements} onChange={set("achievements")} placeholder="e.g. 2025 Maharashtra State Championship — Gold, Women's singles" />
        {err("achievements")}
      </div>

      <fieldset className={j.reach}>
        <legend className={styles.label}>
          How can we reach you?<span className={styles.required}>*</span> <small>at least one</small>
        </legend>
        <div className={styles.row}>
          <input className={styles.input} value={v.phone} onChange={set("phone")} placeholder="Phone (WhatsApp)" inputMode="tel" autoComplete="tel" aria-label="Phone" aria-invalid={!!errors.phone || undefined} />
          <input className={styles.input} value={v.instagram} onChange={set("instagram")} placeholder="Instagram @username" aria-label="Instagram" aria-invalid={!!errors.instagram || undefined} />
        </div>
        <input className={styles.input} value={v.email} onChange={set("email")} placeholder="Email (optional)" type="email" autoComplete="email" aria-label="Email" aria-invalid={!!errors.email || undefined} />
        {err("phone") ?? err("instagram") ?? err("email")}
      </fieldset>

      <label className={j.consent}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>I agree that my photo and these details may be shown on the website.</span>
      </label>
      {err("consent")}

      {message && <p className={styles.serverError}>{message}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.submit} disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : "Send request"} <span aria-hidden="true">→</span>
        </button>
        {dmUrl && (
          <a className={j.dm} href={dmUrl} target="_blank" rel="noopener noreferrer">
            Or message us on Instagram ↗
          </a>
        )}
      </div>
    </form>
  );
}
