"use client";

import { useEffect, useRef } from "react";
import s from "./Tape.module.css";

/**
 * Two ribbons of type crossing the page at an angle, sliding in opposite
 * directions forever — green tape over black tape. Decorative (hidden from
 * screen readers); transform-only, and paused while off screen.
 */
export function Tape({ top, bottom, className }: { top: string[]; bottom: string[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-paused", !e.isIntersecting), { rootMargin: "120px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Each half of a track holds the words three times, so it always covers wide screens.
  const run = (words: string[]) => [...words, ...words, ...words];
  return (
    <div ref={ref} className={[s.tape, className].filter(Boolean).join(" ")} aria-hidden="true">
      <div className={s.ribbon} data-tone="ink">
        <div className={s.track} data-dir="right">
          {[0, 1].map((half) => (
            <span key={half} className={s.half}>
              {run(bottom).map((w, i) => (
                <span key={i} className={s.word}>
                  {w}
                  <i className={s.star}>✦</i>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
      <div className={s.ribbon} data-tone="volt">
        <div className={s.track} data-dir="left">
          {[0, 1].map((half) => (
            <span key={half} className={s.half}>
              {run(top).map((w, i) => (
                <span key={i} className={s.word}>
                  {w}
                  <i className={s.star}>✦</i>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
