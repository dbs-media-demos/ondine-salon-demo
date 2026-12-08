"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";
import clsx from "clsx";
import { prefersReducedMotion, useDesktopMotion } from "@/lib/motion";

export type ServiceRow = { id: string; num: string; title: string; tagline: string; href: string; image: string; alt: string; from: string };

/**
 * Editorial index of services. On desktop a photo floats after the cursor and crossfades as you move between
 * rows, and a single loose hair (serviceStrand.ts) hangs from under it and trails it; rest on a row and the
 * hair lets go and settles along that row's rule. Phones get inline thumbnails.
 */
export function ServiceIndex({ rows, cursorLabel }: { rows: ServiceRow[]; cursorLabel: string }) {
  const root = useRef<HTMLDivElement>(null);
  const float = useRef<HTMLDivElement>(null);
  const hair = useRef<HTMLCanvasElement>(null);
  const [active, setActiveState] = useState<number | null>(null);
  const activeRef = useRef<number | null>(null);
  const wake = useRef(() => {});
  const setActive = (i: number | null) => {
    activeRef.current = i;
    setActiveState(i);
    wake.current();
  };

  useDesktopMotion(
    ({ gsap }) => {
      const el = root.current;
      const f = float.current;
      if (!el || !f) return;
      const reduced = prefersReducedMotion();
      const xTo = gsap.quickTo(f, "x", { duration: reduced ? 0 : 0.9, ease: "power3.out" });
      const yTo = gsap.quickTo(f, "y", { duration: reduced ? 0 : 0.9, ease: "power3.out" });
      const rTo = gsap.quickTo(f, "rotation", { duration: 1.2, ease: "power3.out" });
      let lastX = 0;
      let movedAt = 0;
      let strand: { wake(): void; dispose(): void } | undefined;
      let loading = false;
      let dead = false;
      // The loose hair: under the photo's lower left while the cursor moves, on the row's rule once it rests
      const strandState = () => {
        const w = f.firstElementChild instanceof HTMLElement ? f.firstElementChild.offsetWidth : 0;
        const x = Number(gsap.getProperty(f, "x"));
        const y = Number(gsap.getProperty(f, "y"));
        const i = activeRef.current;
        let rest: { x: number; y: number } | null = null;
        if (i !== null && performance.now() - movedAt > 320) {
          const li = el.querySelectorAll("li")[i];
          const title = li?.querySelector<HTMLElement>("[data-title]");
          if (li && title) {
            const r = el.getBoundingClientRect();
            rest = { x: title.getBoundingClientRect().left - r.left, y: li.getBoundingClientRect().bottom - r.top };
          }
        }
        return { anchor: { x: x - w * 0.28, y: y + (w * 4) / 3 / 2 - 4 }, rest, on: i !== null };
      };
      let restTimer = 0;
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        xTo(e.clientX - r.left);
        yTo(e.clientY - r.top);
        if (!reduced) rTo(gsap.utils.clamp(-8, 8, (e.clientX - lastX) * 0.4));
        lastX = e.clientX;
        movedAt = performance.now();
        if (reduced || dead) return;
        if (!strand && !loading && hair.current) {
          loading = true;
          const cv = hair.current;
          void import("./serviceStrand").then((m) => {
            if (dead) return;
            strand = m.createStrand(cv, el, strandState);
            wake.current = () => strand?.wake();
            strand.wake();
          });
        }
        strand?.wake();
        // Wake it again once the cursor has rested, so it settles
        window.clearTimeout(restTimer);
        restTimer = window.setTimeout(() => strand?.wake(), 340);
      };
      el.addEventListener("pointermove", move);
      return () => {
        dead = true;
        window.clearTimeout(restTimer);
        el.removeEventListener("pointermove", move);
        strand?.dispose();
        wake.current = () => {};
      };
    },
    root,
  );

  return (
    <div ref={root} className="relative" onPointerLeave={() => setActive(null)}>
      <ul className="border-t border-line">
        {rows.map((r, i) => (
          <li key={r.id} className="border-b border-line">
            <Link
              href={r.href}
              data-cursor={cursorLabel}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className="group grid grid-cols-[2.2rem_1fr_auto] items-center gap-x-4 py-6 md:grid-cols-[4rem_1.1fr_1fr_auto] md:gap-x-8 md:py-9 phone:grid-cols-[1.6rem_1fr_auto] phone:gap-x-3 phone:py-2.5"
            >
              <span className="t-eyebrow self-start pt-3 text-muted md:pt-5 phone:pt-2">{r.num}</span>
              <span data-title className="font-serif text-[clamp(2.1rem,6vw,6.2rem)] leading-[0.95] tracking-[-0.03em] transition-[transform,color] duration-700 ease-[var(--ease-out-expo)] group-hover:translate-x-3 group-hover:italic group-hover:text-wine phone:text-[1.5rem] phone:leading-[1.1] phone:tracking-[-0.02em]">
                {r.title}
                <span className="mt-1 hidden font-sans text-[0.8rem] font-normal tracking-normal text-muted phone:block">{r.from}</span>
              </span>
              <span className="hidden max-w-sm text-[0.98rem] leading-relaxed text-muted md:block phone:hidden">{r.tagline}</span>
              <span className="flex items-center gap-4">
                <span className="relative h-16 w-12 shrink-0 overflow-hidden md:hidden phone:block phone:h-14 phone:w-11">
                  <Image src={r.image} alt="" fill sizes="96px" className="object-cover" />
                </span>
                <span className="hidden whitespace-nowrap text-[0.9rem] md:block phone:hidden">{r.from}</span>
                <span
                  aria-hidden
                  className="hidden h-12 w-12 place-items-center rounded-full border border-line transition-all duration-500 group-hover:rotate-[-45deg] group-hover:border-wine group-hover:bg-wine group-hover:text-cream md:grid phone:hidden"
                >
                  →
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {/* The loose hair (desktop, pointer only) */}
      <canvas ref={hair} aria-hidden className="pointer-events-none absolute inset-0 z-30 hidden h-full w-full [@media(hover:hover)]:md:block" />

      {/* Floating preview (desktop, pointer only) */}
      <div
        ref={float}
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 z-20 hidden [@media(hover:hover)]:md:block"
      >
        <div
          className={clsx(
            "relative -translate-x-1/2 -translate-y-1/2 overflow-hidden shadow-[0_30px_60px_-25px_rgb(15_11_12/0.45),0_10px_20px_-12px_rgb(15_11_12/0.3)] transition-[opacity,scale] duration-700 ease-[var(--ease-out-expo)]",
            active === null ? "scale-90 opacity-0" : "scale-100 opacity-100",
          )}
          style={{ width: "clamp(220px, 20vw, 340px)", aspectRatio: "3 / 4" }}
        >
          {rows.map((r, i) => (
            <div
              key={r.id}
              className={clsx(
                "absolute inset-0 transition-[opacity,scale] duration-[650ms] ease-[var(--ease-out-expo)]",
                active === i ? "z-10 scale-100 opacity-100" : "z-0 scale-105 opacity-0",
              )}
            >
              <Image src={r.image} alt="" fill sizes="340px" className="object-cover" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
