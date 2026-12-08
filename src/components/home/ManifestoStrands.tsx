"use client";

import { useRef, type ReactNode } from "react";
import { prefersReducedMotion, useDesktopMotion } from "@/lib/motion";

/** Five loose strands across the manifesto, 1200 × 500 units. */
const STRANDS = [
  { d: "M-60 118 C240 48 450 214 700 138 S1100 44 1260 118", w: 1.4, o: 0.7 },
  { d: "M-60 126 C236 60 452 222 704 146 S1096 56 1260 128", w: 0.6, o: 0.8, hi: true },
  { d: "M-60 262 C200 336 500 190 760 268 S1080 344 1260 250", w: 1.2, o: 0.6 },
  { d: "M-60 352 C300 290 520 414 820 334 S1100 280 1260 360", w: 1.6, o: 0.65 },
  { d: "M-60 196 C260 246 600 116 900 192 S1150 246 1260 182", w: 0.8, o: 0.75, hi: true },
];

/**
 * Desktop: a few fine copper strands drift across the manifesto while its words scrub in. Each is a stretch
 * of hair that travels along its curve (a dash moving along the path) as the whole set drifts sideways, tied
 * to the same scroll as the words. Hidden on phones and under reduced motion (they stay undrawn).
 */
export function ManifestoStrands({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useDesktopMotion(
    ({ gsap }) => {
      const el = ref.current;
      const svg = el?.querySelector<SVGSVGElement>(":scope > svg");
      if (!el || !svg || prefersReducedMotion()) return;
      const paths = svg.querySelectorAll("path");
      const st = { trigger: el, start: "top 85%", end: "bottom 25%", scrub: 0.8 };
      gsap.fromTo(paths, { strokeDashoffset: 0.6 }, { strokeDashoffset: -1.05, ease: "none", stagger: 0.06, scrollTrigger: st });
      gsap.fromTo(svg, { xPercent: -4, yPercent: 3 }, { xPercent: 4, yPercent: -3, ease: "none", scrollTrigger: st });
    },
    ref,
  );

  return (
    <div ref={ref} className="relative">
      {/* Behind the words, so a strand passes under the type rather than striking it through */}
      <svg
        aria-hidden
        viewBox="0 0 1200 500"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute -inset-x-[8%] -inset-y-[10%] hidden h-[120%] w-[116%] mix-blend-multiply md:block phone:hidden!"
      >
        <defs>
          <linearGradient id="ms-hair" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#5a1a29" />
            <stop offset="0.45" stopColor="#9a3d16" />
            <stop offset="1" stopColor="#c98a55" />
          </linearGradient>
        </defs>
        {STRANDS.map((s, i) => (
          <path
            key={i}
            d={s.d}
            pathLength={1}
            fill="none"
            stroke={s.hi ? "#c98a55" : "url(#ms-hair)"}
            strokeWidth={s.w}
            strokeOpacity={s.o}
            strokeLinecap="round"
            strokeDasharray="0.6 2"
            strokeDashoffset={0.6}
          />
        ))}
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}
