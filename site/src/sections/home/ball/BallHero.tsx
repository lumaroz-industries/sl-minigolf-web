"use client";

import { useEffect, useRef, useState } from "react";
import type { HomeContent } from "@/content/schema";
import { P } from "./phases";
import { SoundToggle } from "@/components/sound/SoundToggle";
import { isSoundOn, onSoundChange } from "@/components/sound/soundPref";
import s from "./BallHero.module.css";

/**
 * Homepage hero, driven by scroll: a golf ball in free fall tears through the
 * sky — air streaks, clouds and rings of light rushing past, the camera
 * shaking — heats up like a meteor, burns apart into embers, and the embers
 * gather into the SL Mini Golf Association logo with the tagline beneath.
 * Scroll back up and it plays in reverse.
 *
 * It is its own section (not part of the opening intro): it waits for the
 * intro to finish before drawing, so the two never compete. Without WebGL —
 * or with reduced motion — the logo and tagline simply show.
 */
interface Note {
  kicker: string;
  /** Short name on the chapter rail. */
  label: string;
  title?: string;
  /** "01 / 04" for the community points. */
  index?: string;
  body: string;
  side: "left" | "right";
  /** Scroll window (progress) in which it shows. */
  from: number;
  to: number;
}

/** The homepage story, spread along the fall (before the ball starts to burn). */
function buildNotes(intro: HomeContent["intro"], vm: HomeContent["visionMission"], community: HomeContent["community"]): Note[] {
  const items = community.items.slice(0, 4);
  const list: Array<Omit<Note, "side" | "from" | "to">> = [
    { kicker: "Beyond the game", label: "The game", body: intro.short },
    { kicker: intro.kicker, label: "Who we are", title: intro.heading, body: intro.body },
    { kicker: vm.kicker, label: "Vision", title: "Vision", body: vm.vision },
    { kicker: vm.kicker, label: "Mission", title: "Mission", body: vm.mission },
    ...items.map((it, i) => ({ kicker: community.kicker, label: it.title, index: `${String(i + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`, title: it.title, body: it.body })),
  ];
  const start = 0.07;
  const end = P.dissolveStart - 0.02;
  const span = (end - start) / list.length;
  return list.map((n, i) => ({ ...n, side: i % 2 ? "right" : "left", from: start + i * span, to: start + (i + 1) * span }));
}

// Keep unchanged values out of style invalidation (especially inactive chapters).
const setStyle = (el: HTMLElement, property: string, value: string) => {
  if (el.style.getPropertyValue(property) !== value) el.style.setProperty(property, value);
};

const fade = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The opening intro (Enter screen or acts) is on, or about to be (home, not yet decided). */
const introOn = () => {
  const v = document.documentElement.dataset.siteIntro;
  return v !== "done" && v !== "skip" && location.pathname === "/";
};

/** Runs once the intro has finished (its event, or its "done" mark, whichever comes first). */
function afterIntro(fn: () => void) {
  let fired = false;
  const run = () => {
    if (fired) return;
    fired = true;
    window.removeEventListener("sl-intro-done", run);
    mo.disconnect();
    fn();
  };
  const mo = new MutationObserver(() => !introOn() && run());
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-site-intro"] });
  window.addEventListener("sl-intro-done", run, { once: true });
  if (!introOn()) run();
  return () => {
    fired = true;
    window.removeEventListener("sl-intro-done", run);
    mo.disconnect();
  };
}

export function BallHero({
  hero,
  intro,
  visionMission,
  community,
}: {
  hero: HomeContent["hero"];
  intro: HomeContent["intro"];
  visionMission: HomeContent["visionMission"];
  community: HomeContent["community"];
}) {
  const notes = buildNotes(intro, visionMission, community);
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cancelSkip = useRef<() => void>(() => {});
  const [mode, setMode] = useState<"static" | "live">("live");

  useEffect(() => {
    const el = root.current;
    const st = stage.current;
    const cv = canvas.current;
    if (!el || !st || !cv) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gl = false;
    try {
      gl = !!document.createElement("canvas").getContext("webgl2");
    } catch {}
    // Data saver on, or a phone with very little memory: the still version (no 3D download).
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const modest = nav.connection?.saveData === true || (nav.deviceMemory ?? 8) <= 2 || (navigator.hardwareConcurrency ?? 8) <= 2;
    if (!gl || reduced || modest) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- capability check after mount
      setMode("static");
      el.setAttribute("data-ready", "");
      return;
    }

    let scene: import("./ballScene").BallScene | undefined;
    let audio: import("./fallSound").FallAudio | undefined;
    let onScreen = true;
    let started = false;
    let cancelled = false;
    let raf = 0;
    let readyTimeout = 0;
    let removeUnlock = () => {};
    let stopIntroWait = () => {};
    const stopRuntime = () => {
      cancelled = true;
      window.clearTimeout(readyTimeout);
      stopIntroWait();
      cancelAnimationFrame(raf);
      removeUnlock();
      cancelSkip.current();
      audio?.dispose();
      audio = undefined;
      scene?.dispose();
      scene = undefined;
    };
    const fallback = () => {
      if (cancelled) return;
      stopRuntime();
      el.removeAttribute("data-ready");
      // Discard the last scroll-driven visibility before showing the stacked story.
      st.querySelectorAll<HTMLElement>("[data-note]").forEach((note) => {
        note.style.removeProperty("visibility");
        note.style.removeProperty("--o");
      });
      st.removeAttribute("data-formed");
      st.removeAttribute("data-started");
      setMode("static");
    };
    const onContextLost = () => fallback();
    cv.addEventListener("webglcontextlost", onContextLost);
    // The loading watchdog begins only after the opening has released the stage.
    const introReady = new Promise<void>((resolve) => {
      const ready = () => {
        if (!cancelled) readyTimeout = window.setTimeout(fallback, 12000);
        resolve();
      };
      if (introOn()) {
        const stop = afterIntro(ready);
        stopIntroWait = () => { stop(); resolve(); };
      } else ready();
    });
    const light = Math.min(window.innerWidth, window.innerHeight) < 600 || (navigator.hardwareConcurrency ?? 8) <= 4;

    const progress = () => {
      const r = el.getBoundingClientRect();
      const travel = r.height - window.innerHeight;
      return travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
    };

    function place() {
      if (!scene || !st) return;
      const r = scene.logoRect();
      st.style.setProperty("--logo-w", `${r.width}px`);
      st.style.setProperty("--logo-cy", `${r.cy}px`);
    }

    // Page-side effects that follow the scene: vignette strength and the logo/tagline reveal.
    const sync = () => {
      raf = 0;
      if (cancelled) return;
      if (scene) {
        scene.setProgress(progress());
        setStyle(st, "--speed", scene.intensity.toFixed(3));
        st.toggleAttribute("data-formed", scene.progress > P.formEnd - 0.02);
        st.toggleAttribute("data-started", scene.progress > 0.015);
        // The story notes beside the ball fade in and out with the scroll.
        const p = scene.progress;
        let active = -1;
        noteEls.forEach((n, i) => {
          const { from, to } = notes[i];
          const w = Math.min(0.02, (to - from) / 4);
          const o = fade(from, from + w, p) * (1 - fade(to - w, to, p));
          setStyle(n, "--o", o.toFixed(3));
          const visibility = o > 0.001 ? "visible" : "hidden";
          if (n.style.visibility !== visibility) n.style.visibility = visibility;
          if (p >= from && p < to) active = i;
          // The chapter rail: each segment fills while its chapter is on screen.
          const seg = segEls[i];
          if (seg) setStyle(seg, "--f", Math.min(1, Math.max(0, (p - from) / (to - from))).toFixed(3));
        });
        if (String(active) !== st.dataset.chapter) {
          st.dataset.chapter = String(active);
          segEls.forEach((el, i) => el.toggleAttribute("data-on", i === active));
        }
        audio?.update(scene.audio, onScreen);
        if (!el.hasAttribute("data-ready")) {
          window.clearTimeout(readyTimeout);
          el.setAttribute("data-ready", "");
        }
      }
      if (onScreen) raf = requestAnimationFrame(sync);
    };

    (async () => {
      try {
        const [{ BallScene }, { FallAudio }] = await Promise.all([import("./ballScene"), import("./fallSound")]);
        // The modules can download behind the gate; rendering waits for the intro.
        await introReady;
        if (cancelled) return;
        const pause = () =>
          new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
        scene = new BallScene({ canvas: cv, light, onEvent: (e) => audio?.event(e), pause });
        if (location.search.includes("debug-ball")) (window as unknown as { __slBall: unknown }).__slBall = scene;
        await scene.prepare();
        if (cancelled) return;
        place();
        const go = () => {
          if (cancelled || !scene) return;
          started = true;
          scene.setVisible(onScreen);
          scene.start();
          raf = requestAnimationFrame(sync);
          // Sound: plays by itself if the browser allows; otherwise from the first tap, click or key.
          try {
            audio = new FallAudio();
            audio.enabled = isSoundOn();
            void audio.unlock().then((on) => {
              if (on || cancelled) return;
              const unlock = () => {
                void audio?.unlock();
                for (const ev of ["pointerdown", "keydown", "touchend"]) window.removeEventListener(ev, unlock, true);
              };
              for (const ev of ["pointerdown", "keydown", "touchend"]) window.addEventListener(ev, unlock, true);
              removeUnlock = () => {
                for (const ev of ["pointerdown", "keydown", "touchend"]) window.removeEventListener(ev, unlock, true);
              };
            });
          } catch {
            audio = undefined;
          }
        };
        // Let the opening intro have the graphics card to itself first.
        // Wait for the Enter screen and the intro to finish: otherwise (where the
        // browser allows sound without a tap, as in the app) the wind plays
        // behind the Enter screen and mixes with the intro.
        go();
      } catch (err) {
        if (cancelled) return;
        console.error("Hero animation unavailable:", err);
        fallback();
      }
    })();

    const onResize = () => {
      scene?.resize();
      place();
    };
    window.addEventListener("resize", onResize);
    const noteEls = Array.from(st.querySelectorAll<HTMLElement>("[data-note]"));
    const segEls = Array.from(st.querySelectorAll<HTMLElement>("[data-seg]"));
    // The Sound on/off choice (from either button on the page), remembered for next time.
    const offSound = onSoundChange((on) => {
      if (!audio) return;
      audio.enabled = on;
      if (on) void audio.unlock(); // the button click lets the browser start it
    });
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      scene?.setVisible(onScreen);
      if (!started || !scene) return;
      if (onScreen) {
        if (!raf) raf = requestAnimationFrame(sync);
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
        audio?.update(scene.audio, false);
        // Initial ready marker is still settled even if the reader skipped the scene.
        if (!el.hasAttribute("data-ready")) {
          window.clearTimeout(readyTimeout);
          el.setAttribute("data-ready", "");
        }
      }
    });
    io.observe(el);
    return () => {
      stopRuntime();
      cv.removeEventListener("webglcontextlost", onContextLost);
      window.removeEventListener("resize", onResize);
      io.disconnect();
      offSound();
    };
  }, []);

  return (
    <section ref={root} className={s.hero} data-journey-root="" data-mode={mode} aria-labelledby="hero-title">
      <div ref={stage} className={s.stage}>
        <canvas ref={canvas} className={s.canvas} aria-hidden="true" />
        <div className={s.vignette} aria-hidden="true" />
        {/* The crisp logo: fades in over the particle logo once it has formed (or shows at once without animation). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.logo} src="/brand/slmga-logo-dark.svg" alt="" width={1806} height={250} aria-hidden="true" />
        <div className={s.copy}>
          <h1 id="hero-title" className="visually-hidden">
            {hero.title}
          </h1>
          <p className={s.tagline}>
            <span>{hero.taglineLines[0]}</span> <span>{hero.taglineLines[1]}</span>
          </p>
          <p className={s.supporting}>{hero.supporting}</p>
        </div>
        {/* The story, beside the falling ball (plain stacked text without the animation). */}
        <div className={s.notes}>
          {notes.map((n, i) => (
            <article key={i} data-note="" className={s.note}>
              <span className={s.num} aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className={s.noteText}>
                <span className={s.kicker}>
                  {n.kicker}
                  {n.index && <b>{n.index}</b>}
                </span>
                {n.title && <h2 className={s.noteTitle}>{n.title}</h2>}
                <p className={s.noteBody}>{n.body}</p>
              </div>
            </article>
          ))}
        </div>
        {/* Chapter rail: where you are in the story (a column on the right; bars along the top on phones). */}
        <ol className={s.rail} aria-hidden="true">
          {notes.map((n, i) => (
            <li key={i} data-seg="" data-i={i} className={s.seg}>
              <i className={s.segFill} />
              <span className={s.segNum}>{String(i + 1).padStart(2, "0")}</span>
              <span className={s.segLabel}>{n.label}</span>
            </li>
          ))}
        </ol>

        <div className={s.controls}>
          <SoundToggle />
          <button
            type="button"
            className={`diamond-btn ${s.skip}`}
            onClick={() => {
              // Race through the whole fall to the formed logo — a very fast auto-scroll.
              const el = root.current;
              if (!el) return;
              const top = el.getBoundingClientRect().top + window.scrollY;
              const from = window.scrollY;
              const to = top + el.offsetHeight - window.innerHeight;
              if (to <= from) return;
              const duration = 1800;
              const start = performance.now();
              cancelSkip.current();
              let stop = false;
              let frame = 0;
              const cancel = () => {
                stop = true;
                cancelAnimationFrame(frame);
                for (const ev of ["wheel", "touchstart", "keydown"]) window.removeEventListener(ev, cancel);
              };
              cancelSkip.current = cancel;
              // Scrolling yourself takes over again.
              for (const ev of ["wheel", "touchstart", "keydown"]) window.addEventListener(ev, cancel, { once: true, passive: true });
              const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
              const step = (now: number) => {
                if (stop) return;
                const k = Math.min(1, (now - start) / duration);
                window.scrollTo({ top: from + (to - from) * ease(k), behavior: "instant" });
                if (k < 1) frame = requestAnimationFrame(step);
                else cancel();
              };
              frame = requestAnimationFrame(step);
            }}
          >
            Skip
            <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
              <path d="M12 4v15M6 13l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <span className={s.cue} aria-hidden="true">
          Scroll to fall
          <i />
        </span>
      </div>
    </section>
  );
}
