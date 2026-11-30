import { getStorage } from "./storage";
import { ContentError } from "./content";
import { playerSections, type PlayerSection } from "@/content/schema";
import { safeEqual, sha256, isHex } from "../crypto";

/**
 * Position locks ("pins"): a player can be locked at their position in a
 * level section (International, National), or in their place in the Top 7.
 * A locked player can't be moved or removed by anyone in the admin; only the
 * lock password can lock or unlock a position.
 *
 * The browser stretches the lock password (PBKDF2-SHA256, 600,000 rounds,
 * with the salt from meta.lock_salt) and sends that "proof"; only SHA-256 of
 * the proof is stored (meta.lock_verifier), set by an owner in the admin.
 */
const LOCKS_FILE = "src/content/sources/local/locks.json";

let lockDb: D1Database | null = null;
/** The database used for the lock password (set per request by the router). */
export const useLockDb = (db: D1Database) => (lockDb = db);

async function meta(key: string) {
  return (await lockDb!.prepare("select value from meta where key = ?").bind(key).first<{ value: string }>())?.value ?? null;
}
export const lockSalt = () => meta("lock_salt");
export const lockPasswordSet = async () => (await meta("lock_verifier")) !== null;
export async function setLockVerifier(verifier: string) {
  await lockDb!.prepare("insert or replace into meta (key, value) values ('lock_verifier', ?)").bind(await sha256(verifier)).run();
}

export async function isLockPassword(proof: unknown): Promise<boolean> {
  if (!isHex(proof, 64)) return false;
  const stored = await meta("lock_verifier");
  return !!stored && safeEqual(await sha256(proof), stored);
}

export type Pins = Record<PlayerSection, Record<string, number>> & {
  /** Top 7 place (e.g. "left-1", "center") → player slug. */
  "top-seven": Record<string, string>;
};

/** A short pause after a wrong password, so guessing it is slow. */
const slowDown = () => new Promise((r) => setTimeout(r, 1200));

/** Player slug → position (1 = first) for each level section, and the locked Top 7 places. */
export async function readPins(): Promise<Pins> {
  let d: { pins?: Partial<Pins> } = {};
  try {
    d = JSON.parse((await getStorage().readText(LOCKS_FILE)) ?? "{}");
  } catch {}
  const out = { "top-seven": { ...(d.pins?.["top-seven"] ?? {}) } } as Pins;
  for (const s of playerSections) out[s] = { ...(d.pins?.[s] ?? {}) };
  return out;
}

const pinsText = (pins: Pins) => JSON.stringify({ pins }, null, 2) + "\n";

/** Refuses a section list that moves or drops a locked player. */
export async function assertSectionPins(section: PlayerSection, list: unknown) {
  const pins = (await readPins())[section];
  const arr = Array.isArray(list) ? list.map(String) : [];
  for (const [slug, pos] of Object.entries(pins)) {
    if (arr[pos - 1] !== slug) throw new ContentError(`A locked player must stay at position ${pos}. Unlock their position first (lock password needed).`);
  }
}

/** Refuses a Top 7 line-up that changes a locked place. */
export async function assertTopSevenPins(lineup: Record<string, unknown>) {
  const pins = (await readPins())["top-seven"];
  for (const [slot, slug] of Object.entries(pins)) {
    if (String(lineup[slot] ?? "") !== slug) throw new ContentError("A locked place in the Top 7 can't be changed. Unlock it first (lock password needed).");
  }
}

/** True if the player is locked anywhere (so they can't be deleted). */
export async function isPinned(slug: string) {
  const p = await readPins();
  return playerSections.some((s) => slug in p[s]) || Object.values(p["top-seven"]).includes(slug);
}

/** Checks a lock password (for the lock box). */
export async function checkLockPassword(password: unknown) {
  if (await isLockPassword(password)) return true;
  await slowDown();
  return false;
}

/**
 * Locks or unlocks one position (needs the lock password). The position is
 * taken from what is published now, so it is exactly what the website shows.
 */
export async function setPin(input: { section?: unknown; key?: unknown; locked?: unknown; password?: unknown }, current: { sections: Record<PlayerSection, string[]>; topSeven: Record<string, string | null> }): Promise<{ commit: string; pins: Pins }> {
  if (!(await isLockPassword(input.password))) {
    await slowDown();
    throw new ContentError("Wrong lock password.");
  }
  const pins = await readPins();
  const key = String(input.key ?? "");
  const sec = input.section as PlayerSection;
  if ((playerSections as readonly unknown[]).includes(input.section)) {
    if (input.locked) {
      const pos = current.sections[sec].indexOf(key) + 1;
      if (!pos) throw new ContentError("Publish the list with this player in it first, then lock their position.");
      pins[sec][key] = pos;
    } else delete pins[sec][key];
  } else if (input.section === "top-seven") {
    if (input.locked) {
      const slug = current.topSeven[key];
      if (!slug) throw new ContentError("Publish a player in this place first, then lock it.");
      pins["top-seven"][key] = slug;
    } else delete pins["top-seven"][key];
  } else throw new ContentError("Unknown section.");
  const commit = await getStorage().commit(`Admin: ${input.locked ? "Lock" : "Unlock"} a position (${String(input.section)})`, [{ path: LOCKS_FILE, text: pinsText(pins) }]);
  return { commit, pins };
}
