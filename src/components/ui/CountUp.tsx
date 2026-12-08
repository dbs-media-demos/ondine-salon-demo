"use client";

import { useRef } from "react";
import { prefersReducedMotion, useDesktopMotion } from "@/lib/motion";

/**
 * A number that is always its real value: it never counts up from 0, so a half-way "292" or "3.6★" can
 * never show. On desktop, as it scrolls into view, its digits settle into place one after another
 * (a small lift and brighten), like a price ticking over. The value is in the HTML.
 */
export function CountUp({ value, decimals = 0, className, locale = "sr" }: { value: number; decimals?: number; className?: string; locale?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const text = new Intl.NumberFormat(locale === "sr" ? "sr-Latn-RS" : "en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);

  useDesktopMotion(({ gsap }) => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const chars = el.querySelectorAll<HTMLElement>("[data-ch]");
    gsap.fromTo(
      chars,
      { yPercent: 28, opacity: 0.45 },
      { yPercent: 0, opacity: 1, duration: 0.9, ease: "expo.out", stagger: 0.09, scrollTrigger: { trigger: el, start: "top 88%", once: true } },
    );
  });

  return (
    <span ref={ref} className={className} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} data-ch aria-hidden className="inline-block">
          {c}
        </span>
      ))}
    </span>
  );
}
