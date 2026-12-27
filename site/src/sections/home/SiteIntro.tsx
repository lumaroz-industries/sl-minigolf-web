"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { preload } from "react-dom";
import { IntroAudio } from "./introSound";
import { SoundToggle } from "@/components/sound/SoundToggle";
import { isSoundOn } from "@/components/sound/soundPref";
import { unlockAudio } from "@/components/sound/audioContext";
import s from "./SiteIntro.module.css";

export interface IntroPerson {
  name: string;
  role: string;
  /** Cut-out portrait (transparent background). */
  photo?: string;
  handle?: string;
  /** Finish, matching their Social Media card. */
  finish: "gold" | "diamond";
  /** Word drifting large behind them (defaults to their full name). */
  ghost?: string;
}

/**
 * Timeline (seconds from the tap): logo 0–1.4 · founder 1.4–4.9 · designer
 * 4.9–8.4 · then the homepage. The slash from the SL logo sweeps across at
 * 1.0 and 4.5 s. The sound cues (introSound.ts) follow the same times.
 */
const SEQUENCE_MS = 8400;
/** With reduced motion only the logo shows, briefly. */
const REDUCED_MS = 1300;

/** Sparkles for the diamond act: x %, y %, size px, delay s. */
const SPARKLES: Array<[number, number, number, number]> = [
  [14, 20, 10, 0.4], [30, 74, 7, 0.9], [47, 12, 12, 1.3], [62, 84, 8, 0.6], [74, 16, 11, 1.7], [90, 58, 9, 1.1],
];

/**
 * The homepage opening, rebuilt for smoothness.
 *
 * Every moving part only changes `transform` and `opacity` of layers that are
 * painted once, so the graphics card animates them without the page
 * redrawing anything (no animated filters, gradients, clip-paths or text
 * effects). The portraits are decoded before the first act starts. While it
 * plays, the 3D hero waits (see BallHero), so nothing competes for frames.
 *
 * Plays every time the homepage opens. A fresh visit first shows the Enter
 * screen (the tap lets the browser play the sound); the 3D hero is built
 * behind it while it waits.
 */
export function SiteIntro({ tagline, people }: { tagline: string[]; people: IntroPerson[] }) {
  const path = usePathname();
  const home = path === "/";
  const [run, setRun] = useState(0);
  const [gone, setGone] = useState(!home);
  const [leaving, setLeaving] = useState(false);
  const [entered, setEntered] = useState(false);
  /** True when the acts start from the Enter screen (the logo is already showing). */
  const [fromGate, setFromGate] = useState(false);
  const audio = useRef<IntroAudio | null>(null);
  const started = useRef(0);
  const root = useRef<HTMLDivElement>(null);

  // Coming back to the homepage from another page plays it again.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    if (home) {
      setRun((n) => n + 1);
      setGone(false);
      setLeaving(false);
      setEntered(false);
      setFromGate(false);
    } else setGone(true);
  }

  /** Starts the acts right away (the portraits were decoded while the page waited; their act begins at 1.4 s anyway). */
  function begin() {
    setEntered(true);
  }

  // Decode the portraits as soon as the overlay is up, so they are ready long before their acts.
  useEffect(() => {
    if (!home || gone) return;
    root.current?.querySelectorAll<HTMLImageElement>("img[data-intro-img]").forEach((i) => void i.decode().catch(() => undefined));
  }, [home, gone, run]);

  // No Enter screen when coming back to the homepage from another page of the site
  // (the browser already allows sound), with sound off, or with reduced motion.
  // A fresh page load always shows it: a tap that lands while the page is still
  // starting up must not count as "already interacted" and skip the screen.
  useLayoutEffect(() => {
    if (!home || gone || entered) return;
    // Enter was tapped while the page was still starting up (remembered by the inline script below): start now.
    const w = window as Window & { __slEnter?: boolean };
    if (w.__slEnter) {
      w.__slEnter = false;
      enter();
      return;
    }
    const active = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
    if ((run > 0 && active) || !isSoundOn() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) begin();
    else document.documentElement.dataset.siteIntro = "gate";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home, gone, entered, run]);

  /** The tap on Enter: start the sound inside the tap (so the browser allows it), then the acts. */
  function enter() {
    (window as Window & { __slEnter?: boolean }).__slEnter = false;
    if (isSoundOn())
      try {
        // Unlocks sound for the whole page (the falling ball's sound too).
        void unlockAudio();
        audio.current = new IntroAudio();
      } catch {}
    setFromGate(true);
    begin();
  }

  /** Sound on/off from the button (inside the click, so the browser allows it). */
  function toggleSound(on: boolean) {
    if (!on) {
      audio.current?.fadeOut(0.25);
      audio.current = null;
      return;
    }
    if (!entered) return; // the Enter tap will start it
    try {
      const a = new IntroAudio();
      audio.current = a;
      const at = (performance.now() - started.current) / 1000;
      void unlockAudio().then(() => a.schedule(at));
    } catch {}
  }

  // The acts: sound, then leave on time.
  useEffect(() => {
    if (!home || gone || !entered) return;
    document.documentElement.dataset.siteIntro = "play";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    started.current = performance.now();

    let a: IntroAudio | null = null;
    const elapsed = () => (performance.now() - started.current) / 1000;
    const start = () => {
      if (!a || a.ctx.state === "closed") return;
      unlockAudio()
        .then(() => a && a.running && elapsed() < SEQUENCE_MS / 1000 && a.schedule(elapsed()))
        .catch(() => undefined);
    };
    const onGesture = () => (start(), removeGesture());
    const removeGesture = () => {
      for (const ev of ["pointerdown", "keydown", "touchend"]) window.removeEventListener(ev, onGesture, true);
    };
    if (!reduced && isSoundOn()) {
      try {
        a = audio.current ?? new IntroAudio();
        audio.current = a;
        if (a.running) a.schedule(0);
        else {
          start();
          for (const ev of ["pointerdown", "keydown", "touchend"]) window.addEventListener(ev, onGesture, true);
        }
      } catch {
        a = null;
      }
    }
    const t = window.setTimeout(() => setLeaving(true), reduced ? REDUCED_MS : SEQUENCE_MS);
    return () => {
      window.clearTimeout(t);
      removeGesture();
    };
  }, [home, gone, run, entered]);

  // The opening behaves like a modal: background controls cannot be reached
  // by keyboard or assistive technology until the experience is dismissed.
  useLayoutEffect(() => {
    if (!home || gone) return;
    const dialog = root.current;
    if (!dialog || !dialog.parentElement) return;
    const siblings = Array.from(dialog.parentElement.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== dialog &&
        !el.inert && !["SCRIPT", "STYLE", "LINK", "META", "TEMPLATE"].includes(el.tagName),
    );
    siblings.forEach((el) => { el.inert = true; });
    const focusable = () => Array.from(dialog.querySelectorAll<HTMLElement>(
      'button:not([disabled]):not([tabindex="-1"]), a[href]:not([tabindex="-1"])',
    )).filter((el) => !el.closest('[aria-hidden="true"]') && el.getClientRects().length > 0);
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const controls = focusable();
      if (!controls.length) {
        event.preventDefault();
        dialog.focus({ preventScroll: true });
        return;
      }
      const index = controls.indexOf(document.activeElement as HTMLElement);
      if (index === -1 || (event.shiftKey ? index === 0 : index === controls.length - 1)) {
        event.preventDefault();
        controls[event.shiftKey ? controls.length - 1 : 0].focus({ preventScroll: true });
      }
    };
    dialog.addEventListener("keydown", trap);
    return () => {
      dialog.removeEventListener("keydown", trap);
      siblings.forEach((el) => { el.inert = false; });
      if (dialog.contains(document.activeElement) || document.activeElement === document.body) {
        document.getElementById("main-content")?.focus({ preventScroll: true });
      }
    };
  }, [home, gone, run]);

  // Keep focus on the visible gate/skip control when the acts begin.
  useLayoutEffect(() => {
    if (!home || gone) return;
    root.current?.querySelector<HTMLElement>(entered ? "[data-intro-skip]" : "[data-enter]")
      ?.focus({ preventScroll: true });
  }, [home, gone, entered, run]);

  // Escape always dismisses the intro, including the initial Enter screen.
  useEffect(() => {
    if (!home || gone || leaving) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (entered) setLeaving(true);
      else setGone(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [home, gone, leaving, entered]);

  // Leaving: the sound fades with the picture; the homepage may now use the graphics card.
  useEffect(() => {
    if (!leaving) return;
    document.documentElement.dataset.siteIntro = "done";
    window.dispatchEvent(new Event("sl-intro-done"));
    audio.current?.fadeOut(1.2);
    audio.current = null;
    // A cancelled CSS animation (or an interrupted transition) must never trap the visitor.
    const fallback = window.setTimeout(() => setGone(true), 1100);
    return () => window.clearTimeout(fallback);
  }, [leaving]);

  // Unmounting mid-intro (navigating away): release the 3D hero.
  useEffect(() => {
    if (gone && document.documentElement.dataset.siteIntro !== "skip") {
      document.documentElement.dataset.siteIntro = "done";
      window.dispatchEvent(new Event("sl-intro-done"));
    }
  }, [gone]);

  // The portraits load first, at top priority.
  if (home) for (const p of people) if (p.photo) preload(p.photo, { as: "image", fetchPriority: "high" });

  if (gone) return null;
  return (
    <>
      {/* Hides the overlay before first paint on every page except the homepage. */}
      <script dangerouslySetInnerHTML={{ __html: `if(location.pathname!=="/")document.documentElement.dataset.siteIntro="skip";else document.addEventListener("click",function(e){var t=e.target;if(t&&t.closest&&t.closest("[data-enter]")&&!document.querySelector("[data-entered]"))window.__slEnter=true},true)` }} />
      <div
        key={run}
        ref={root}
        className={s.intro}
        role="dialog"
        aria-modal="true"
        aria-label="Opening introduction"
        tabIndex={-1}
        data-entered={entered || undefined}
        data-leave={leaving || undefined}
        onClick={() => {
          if (!entered) return enter();
          // Tap to skip — but not in the first moments, so the tap that pressed Enter can't also skip the intro.
          if (performance.now() - started.current > 1200) setLeaving(true);
        }}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && /introOut|late/.test(e.animationName)) setGone(true);
        }}
      >
        <SoundToggle className={s.soundBtn} onToggle={toggleSound} />

        {/* Enter screen: the one tap lets the browser play the sound. Same layout as act 1, so the logo stays put on the tap. */}
        <div className={s.gate} aria-hidden={entered || undefined}>
          <span className={s.rings} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <div className={s.stack}>
            <div className={s.logoWrap}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={s.logo} src="/brand/slmga-logo-dark.svg" alt="SL Mini Golf Association" width={520} height={120} />
              <span className={s.sweep} />
            </div>
            <p className={s.legend}>Super Legends · Mini Golf Association</p>
            <div className={s.slot}>
              <button type="button" data-enter="" className={s.enterBtn} tabIndex={entered ? -1 : 0} onClick={(e) => (e.stopPropagation(), enter())}>
                <span>Enter</span>
                <span className={s.enterIcon}>
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </button>
              <p className={s.gateNote}>
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                  <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
                  <path d="M16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                Sound on for the full experience
              </p>
            </div>
          </div>
        </div>

        {/* The portraits are in the page from the start (hidden) so they can be decoded before the acts. */}
        <div className={s.acts} data-run={entered || undefined} data-from-gate={fromGate || undefined}>
          {/* Act 1 — the brand */}
          <section className={`${s.act} ${s.brandAct}`} aria-hidden="true">
            <div className={s.brandGlow} />
            <div className={s.stack}>
              <div className={s.logoWrap}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={s.logo} src="/brand/slmga-logo-dark.svg" alt="" width={520} height={120} />
                <span className={s.sweep} />
              </div>
              <p className={s.legend}>Super Legends · Mini Golf Association</p>
              <div className={s.slot}>
                <span className={s.rule} />
                <p className={s.tagline}>
                  {tagline.map((t, i) => (
                    <span key={t} style={{ "--i": i } as React.CSSProperties}>
                      {t}
                    </span>
                  ))}
                </p>
              </div>
            </div>
          </section>

          {/* Acts 2 and 3 — the two people behind it, built the same way */}
          {people.slice(0, 2).map((p, i) => {
            const [first, ...restWords] = p.name.split(" ");
            const roles = p.role.split(/\s*&\s*/);
            const diamond = p.finish === "diamond";
            return (
              <section key={p.name} aria-hidden="true" className={`${s.act} ${s.person}`} data-finish={p.finish} data-act={i + 2}>
                <div className={s.personGlow} />
                {diamond && <div className={s.rays} />}
                <span className={s.ghost}>{p.ghost ?? p.name}</span>
                {diamond &&
                  SPARKLES.map(([x, y, size, d], k) => (
                    <i key={k} className={s.sparkle} style={{ left: `${x}%`, top: `${y}%`, "--size": `${size}px`, "--d": `${d}s` } as React.CSSProperties} />
                  ))}
                {p.photo && (
                  <div className={s.portrait}>
                    <div className={s.portraitPush}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.photo} alt="" fetchPriority="high" loading="eager" decoding="async" data-intro-img="" />
                    </div>
                  </div>
                )}
                <div className={s.card}>
                  <span className={s.kicker}>
                    <i />
                    {i === 0 ? "Founded by" : "Designed & built by"}
                  </span>
                  <h2 className={s.name}>
                    <span className={s.line}>
                      <span>{first}</span>
                    </span>
                    <span className={s.line}>
                      <span>{restWords.join(" ")}</span>
                    </span>
                  </h2>
                  <span className={s.chips}>
                    {roles.map((r, k) => (
                      <span key={r} className={s.chip} style={{ "--c": k } as React.CSSProperties}>
                        {r}
                      </span>
                    ))}
                  </span>
                  {p.handle && <span className={s.handle}>{p.handle}</span>}
                  {diamond && (
                    <span className={s.entering}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/brand/lumaroz-concept75-white.svg" alt="" width={26} height={26} />
                      <span>LUMAROZ <small>· Design studio</small></span>
                    </span>
                  )}
                </div>
              </section>
            );
          })}

          {/* The slash from the SL logo, sweeping across between acts. */}
          <span className={s.slash} data-n="1" aria-hidden="true" />
          <span className={s.slash} data-n="2" aria-hidden="true" />
        </div>

        <button
          type="button"
          className={s.skipBtn}
          data-intro-skip=""
          onClick={(e) => {
            e.stopPropagation();
            if (entered) setLeaving(true);
            else setGone(true);
          }}
        >
          Skip intro
          <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
            <path d="M6 5l7 7-7 7M14 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </>
  );
}
