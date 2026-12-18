"use client";

import { useEffect, useRef } from "react";

/**
 * A number that counts up from zero the first time it scrolls into view.
 * The real value is in the HTML from the start (search engines, no-JS and
 * reduced motion see it as is); only its text changes while counting.
 */
export function CountUp({ value, className, duration = 1400 }: { value: number; className?: string; duration?: number }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || value <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const fmt = (n: number) => n.toLocaleString("en-IN");
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - k, 4);
          el.textContent = fmt(Math.round(value * eased));
          if (k < 1) raf = requestAnimationFrame(step);
        };
        el.textContent = fmt(0);
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration]);
  return (
    <b ref={ref} className={className}>
      {value.toLocaleString("en-IN")}
    </b>
  );
}
