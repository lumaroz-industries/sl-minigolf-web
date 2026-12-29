"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { StudioCredit } from "@/components/ui/StudioCredit";
import { ADMIN_DOWNLOAD_PATH } from "@/config/app";
import { api } from "./client";
import { can, useUser } from "./data";
import s from "./admin.module.css";
import c from "./credits.module.css";

const BASE_LINKS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/updates", label: "Updates" },
  { href: "/admin/articles", label: "Articles" },
  { href: "/admin/gallery", label: "Gallery" },
  { href: "/admin/players", label: "Players" },
  { href: "/admin/officials", label: "Officials" },
  { href: "/admin/card-maker", label: "Card Maker" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/help", label: "Help" },
];
const ADMIN_LINKS = [{ href: "/admin/activity", label: "Activity" }];
const ACCOUNT_LINKS = [{ href: "/admin/accounts", label: "Accounts" }];

export function AdminNav({ signature }: { signature?: { name: string; url?: string } }) {
  const path = usePathname();
  const user = useUser();
  const LINKS = [...BASE_LINKS, ...(can(user, "admin") ? ADMIN_LINKS : []), ...ACCOUNT_LINKS];
  const [open, setOpen] = useState(false);
  const signOut = async () => {
    await api("POST", "/api/auth/logout");
    window.location.href = "/admin/login";
  };
  const isCurrent = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));
  const current = LINKS.find((l) => isCurrent(l.href));

  // Close the phone menu on navigation and with Escape.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset on route change
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onTap = (e: PointerEvent) => !(e.target as Element).closest?.("[data-admin-menu]") && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onTap);
    return () => (window.removeEventListener("keydown", onKey), document.removeEventListener("pointerdown", onTap));
  }, [open]);

  return (
    <header className={s.bar}>
      <span className={s.adminIdentity}>
        <Link href="/admin" className={s.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/slmga-icon-dark.svg" alt="SL" />
          <span>Admin</span>
        </Link>
        <StudioCredit caption="Built by" compact className={s.adminStudio} />
        {signature && (
          <a className={`${c.signature} ${s.personalSignature}`} href={signature.url ?? "#"} target="_blank" rel="noopener noreferrer">
            Crafted by {signature.name}
          </a>
        )}
      </span>
      <nav className={s.nav} aria-label="Admin">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={isCurrent(l.href) ? "page" : undefined}>
            {l.label}
          </Link>
        ))}
      </nav>
      <button type="button" className={s.menuBtn} data-admin-menu aria-expanded={open} aria-controls="admin-menu" onClick={() => setOpen((v) => !v)}>
        <span className={s.menuIcon} aria-hidden="true" data-open={open || undefined}>
          <i />
          <i />
          <i />
        </span>
        {current?.label ?? "Menu"}
      </button>
      <nav id="admin-menu" className={s.menu} data-admin-menu data-open={open || undefined} aria-label="Admin menu" hidden={!open}>
        <div className={s.menuStudio}>
          <StudioCredit />
          {signature && (
            <a className={c.signature} href={signature.url ?? "#"} target="_blank" rel="noopener noreferrer">
              Crafted by {signature.name}
            </a>
          )}
        </div>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={isCurrent(l.href) ? "page" : undefined} onClick={() => setOpen(false)}>
            {l.label}
            {isCurrent(l.href) && <span aria-hidden="true">◆</span>}
          </Link>
        ))}
        <div className={s.menuEnd}>
          <a href={ADMIN_DOWNLOAD_PATH} className={`${s.btn} ${s.small}`}>
            Get the admin app ↓
          </a>
          <a href="/" target="_blank" rel="noreferrer" className={`${s.btn} ${s.small}`}>
            View site ↗
          </a>
          <button type="button" className={`${s.btn} ${s.small}`} onClick={signOut}>
            Sign out
          </button>
        </div>
      </nav>
      <div className={s.barEnd}>
        <a href={ADMIN_DOWNLOAD_PATH} className={`${s.btn} ${s.small}`} title="Download the SL Admin Android app">
          Admin app ↓
        </a>
        <a href="/" target="_blank" rel="noreferrer" className={`${s.btn} ${s.small}`}>
          View site ↗
        </a>
        <button
          type="button"
          className={`${s.btn} ${s.small}`}
          onClick={signOut}
        >
          Sign out
        </button>
      </div>
    </header>
  );
}
