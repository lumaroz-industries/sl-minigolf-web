// The content store: a small "repository" of files in D1, with the same paths
// the old GitHub repository used (src/content/sources/local/..., public/...).
// The admin logic reads and commits files exactly as before; every commit is
// one D1 transaction.

import { AsyncLocalStorage } from "node:async_hooks";
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";

export interface Change {
  path: string;
  text?: string;
  /** An uploaded binary, by the id returned from putBinary(). */
  blob?: string;
  delete?: true;
}

export interface Storage {
  readText(file: string): Promise<string | null>;
  readBinary(file: string): Promise<Buffer | null>;
  list(folder: string): Promise<string[]>;
  putBinary(data: Buffer): Promise<string>;
  readStaged(id: string): Promise<Buffer | null>;
  /** Applies all changes at once; returns the commit number. */
  commit(message: string, changes: Change[]): Promise<string>;
}

export class StorageError extends Error {}

const ctx = new AsyncLocalStorage<Storage>();
/** Runs `fn` with a storage bound to this request. */
export const withStorage = <T>(s: Storage, fn: () => Promise<T>) => ctx.run(s, fn);
export function getStorage(): Storage {
  const s = ctx.getStore();
  if (!s) throw new StorageError("No storage for this request.");
  return s;
}

const CHUNK = 1_000_000; // below D1's 2 MB row limit
const STAGED = ".staged/";
const HISTORY = ".history/";
const PATH = /^(src\/content\/sources\/local|public)\/[A-Za-z0-9._/-]+$/;
const MIME: Record<string, string> = {
  json: "application/json", md: "text/markdown; charset=utf-8", yaml: "text/yaml; charset=utf-8", yml: "text/yaml; charset=utf-8",
  webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", avif: "image/avif", svg: "image/svg+xml",
};
export const mimeOf = (p: string) => MIME[p.split(".").pop()!.toLowerCase()] ?? "application/octet-stream";
const isText = (p: string) => /\.(json|md|ya?ml)$/i.test(p);

function checkPath(p: string) {
  if (!PATH.test(p) || p.includes("..") || p.includes("//")) throw new StorageError(`Invalid file path: ${p}`);
}

export function d1Storage(db: D1Database, userName: string | null): Storage {
  const cache = new Map<string, Buffer | null>();

  async function read(path: string): Promise<Buffer | null> {
    if (cache.has(path)) return cache.get(path)!;
    const { results } = await db.prepare("select data from file_chunks where path = ? order by idx").bind(path).all<{ data: ArrayBuffer | number[] }>();
    const exists = results.length > 0 || (await db.prepare("select 1 from files where path = ?").bind(path).first()) !== null;
    const buf = exists ? Buffer.concat(results.map((r) => Buffer.from(r.data instanceof ArrayBuffer ? new Uint8Array(r.data) : r.data))) : null;
    cache.set(path, buf);
    return buf;
  }

  const writeStmts = (path: string, data: Buffer) => {
    const chunks = Math.max(1, Math.ceil(data.length / CHUNK));
    const out = [
      db.prepare("delete from file_chunks where path = ?").bind(path),
      db.prepare("insert or replace into files (path, mime, size, sha256, chunks, created_at, created_by) values (?, ?, ?, ?, ?, ?, ?)").bind(
        path, mimeOf(path), data.length, createHash("sha256").update(data).digest("hex"), chunks, Date.now(), userName,
      ),
    ];
    for (let i = 0; i < chunks; i++) out.push(db.prepare("insert into file_chunks (path, idx, data) values (?, ?, ?)").bind(path, i, data.subarray(i * CHUNK, (i + 1) * CHUNK)));
    return out;
  };

  return {
    async readBinary(file) {
      checkPath(file);
      return read(file);
    },
    async readText(file) {
      const b = await this.readBinary(file);
      return b ? b.toString("utf8") : null;
    },
    async list(folder) {
      const prefix = folder.replace(/\/$/, "") + "/";
      const { results } = await db.prepare("select path from files where substr(path, 1, ?) = ? order by path").bind(prefix.length, prefix).all<{ path: string }>();
      return results.map((r) => r.path);
    },
    async putBinary(data) {
      const id = createHash("sha1").update(data).digest("hex");
      const path = STAGED + id;
      if (!(await db.prepare("select 1 from files where path = ?").bind(path).first())) await db.batch(writeStmts(path, data));
      // Staged uploads that were never published are cleared after a day.
      await db.prepare("delete from file_chunks where path in (select path from files where path like '.staged/%' and created_at < ?)").bind(Date.now() - 86400_000).run();
      await db.prepare("delete from files where path like '.staged/%' and created_at < ?").bind(Date.now() - 86400_000).run();
      return id;
    },
    async readStaged(id) {
      if (!/^[0-9a-f]{40}$/.test(id)) return null;
      return read(STAGED + id);
    },
    async commit(message, changes) {
      for (const c of changes) checkPath(c.path);
      const last = await db.prepare("select coalesce(max(id), 0) as id from commits").first<{ id: number }>();
      const id = last!.id + 1;
      const stmts: D1PreparedStatement[] = [];
      for (const c of changes) {
        // Keep the previous version of text files (for undo).
        if (isText(c.path)) {
          const h = `${HISTORY}${id}/${c.path}`;
          stmts.push(db.prepare("insert or ignore into files (path, mime, size, sha256, chunks, created_at, created_by) select ?, mime, size, sha256, chunks, ?, created_by from files where path = ?").bind(h, Date.now(), c.path));
          stmts.push(db.prepare("insert or ignore into file_chunks (path, idx, data) select ?, idx, data from file_chunks where path = ?").bind(h, c.path));
        }
        if (c.delete) {
          stmts.push(db.prepare("delete from file_chunks where path = ?").bind(c.path), db.prepare("delete from files where path = ?").bind(c.path));
        } else if (c.blob) {
          if (!/^[0-9a-f]{40}$/.test(c.blob)) throw new StorageError("Invalid upload id.");
          const src = STAGED + c.blob;
          if (!(await db.prepare("select 1 from files where path = ?").bind(src).first())) throw new StorageError("An uploaded file has expired — please upload it again.");
          stmts.push(
            db.prepare("delete from file_chunks where path = ?").bind(c.path),
            db.prepare("insert or replace into files (path, mime, size, sha256, chunks, created_at, created_by) select ?, ?, size, sha256, chunks, ?, ? from files where path = ?").bind(c.path, mimeOf(c.path), Date.now(), userName, src),
            db.prepare("insert into file_chunks (path, idx, data) select ?, idx, data from file_chunks where path = ?").bind(c.path, src),
          );
        } else {
          stmts.push(...writeStmts(c.path, Buffer.from(c.text ?? "", "utf8")));
        }
        cache.delete(c.path);
      }
      stmts.push(db.prepare("insert into commits (id, at, user_name, message, paths) values (?, ?, ?, ?, ?)").bind(id, Date.now(), userName, message, JSON.stringify(changes.map((c) => c.path))));
      await db.batch(stmts);
      return String(id);
    },
  };
}
