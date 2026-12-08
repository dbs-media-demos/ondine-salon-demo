"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef } from "react";
import clsx from "clsx";
import { prefersReducedMotion, useDesktopMotion } from "@/lib/motion";

export type RailLook = {
  id: string;
  n: string;
  title: string;
  technique: string;
  image: string;
  alt: string;
  href: string;
  /** The shade card's shade closest to this look: its name and its root/tip colours. */
  shade: { name: string; root: string; tip: string };
};

/**
 * A lock of hair combed out flat across the rail, 3600 × 160 user units drawn 300vw wide. Built in the
 * browser, desktop only (phones never get it): ~40 strands around one flowing centre line, dense in the
 * middle, gathering into clumps and fanning out again along the length, with a few flyaways and a soft
 * shadowed body underneath. Catmull-Rom through a point every 200 units, rounded, so it stays light.
 */
function lockMarkup() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const centre = (x: number) => 80 + 24 * Math.sin((x / 1300) * Math.PI * 2 + 0.4) + 9 * Math.sin((x / 520) * Math.PI * 2);
  const half = (x: number) => 9 + 30 * Math.abs(Math.sin((x / 1700) * Math.PI + 0.6));
  const path = (f: (x: number) => number) => {
    const pts: [number, number][] = [];
    for (let x = -200; x <= 3800; x += 200) pts.push([x, f(x)]);
    const r = Math.round;
    let d = `M${pts[0][0]} ${r(pts[0][1])}`;
    for (let k = 0; k < pts.length - 1; k++) {
      const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(pts.length - 1, k + 2)];
      d += `C${r(p1[0] + (p2[0] - p0[0]) / 6)} ${r(p1[1] + (p2[1] - p0[1]) / 6)} ${r(p2[0] - (p3[0] - p1[0]) / 6)} ${r(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]} ${r(p2[1])}`;
    }
    return d;
  };
  const line = (d: string, stroke: string, w: number, o: number) =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w.toFixed(2)}" stroke-opacity="${o.toFixed(2)}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  let out = `<path d="${path(centre)}" fill="none" stroke="url(#lk-base)" stroke-width="34" stroke-opacity="0.22" stroke-linecap="round" filter="url(#lk-soft)"/>`;
  const n = 40;
  for (let i = 0; i < n; i++) {
    // Denser in the middle of the lock: the mean of two random numbers
    const o = (rnd() + rnd() - 1) * 1.15;
    const ph = rnd() * 6.28;
    const per = 260 + rnd() * 260;
    const wob = 2 + rnd() * 3;
    const hi = rnd() < 0.3;
    const d = path((x) => centre(x) + o * half(x) + wob * Math.sin((x / per) * Math.PI * 2 + ph));
    out += line(d, `url(#lk-${hi ? "hi" : "base"})`, hi ? 0.6 + rnd() * 0.5 : 0.7 + rnd() * 1.3, hi ? 0.75 + rnd() * 0.25 : 0.5 + rnd() * 0.45);
  }
  // Flyaways: a few strands that leave the lock and come back
  for (let i = 0; i < 4; i++) {
    const ph = rnd() * 6.28;
    const amp = 18 + rnd() * 16;
    const per = 700 + rnd() * 500;
    out += line(path((x) => centre(x) + amp * Math.sin((x / per) * Math.PI * 2 + ph)), "url(#lk-hi)", 0.5, 0.6);
  }
  return out;
}

/**
 * "Issue 07" rail: a pinned horizontal scroll on desktop, where each photo
 * slides against its frame (inner parallax) and captions drift at their own
 * pace. Phones get the heading above a native swipe rail with scroll-snap.
 */
export function LookbookRail({
  looks,
  heading,
  eyebrow,
  allHref,
  allLabel,
  cursorLabel,
  className,
}: {
  looks: RailLook[];
  heading: React.ReactNode;
  eyebrow: string;
  allHref: string;
  allLabel: string;
  cursorLabel: string;
  className?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const ribbon = useRef<HTMLDivElement>(null);
  const first = looks[0]?.shade;

  useDesktopMotion(
    ({ gsap, ScrollTrigger }) => {
      const el = root.current;
      const tr = track.current;
      if (!el || !tr || prefersReducedMotion()) return;
      const mm = gsap.matchMedia();
      mm.add("(min-width: 768px)", () => {
        const rb = ribbon.current;
        const dist = () => tr.scrollWidth - window.innerWidth;
        // The lock of strands lies across the top edge of the photos (they alternate in height, so it
        // crosses each frame at a different point) and drifts at a third of the rail's pace
        const placeRibbon = () => {
          const photo = tr.querySelector<HTMLElement>("[data-photo]");
          if (!rb || !photo) return;
          rb.style.top = `${photo.getBoundingClientRect().top - el.getBoundingClientRect().top - rb.offsetHeight * 0.5 + photo.offsetHeight * 0.1}px`;
        };
        const tween = gsap.to(tr, {
          x: () => -dist(),
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top top",
            end: () => `+=${dist()}`,
            scrub: 0.6,
            pin: true,
            invalidateOnRefresh: true,
            anticipatePin: 1,
            onRefresh: placeRibbon,
            onUpdate: (self) => rb && gsap.set(rb.firstElementChild, { xPercent: -self.progress * 55 }),
          },
        });
        if (rb) {
          const g = rb.querySelector("g");
          if (g && !g.childElementCount) g.innerHTML = lockMarkup();
          rb.hidden = false;
          placeRibbon();
        }
        // The look in the middle of the screen gives the strands its shade, and its swatch pulses
        const cards = [...tr.querySelectorAll<HTMLElement>("[data-look]")];
        const activate = (card: HTMLElement) => {
          if (card.hasAttribute("data-active")) return;
          cards.forEach((c) => c.removeAttribute("data-active"));
          card.setAttribute("data-active", "");
          el.style.setProperty("--lk-root", card.dataset.root!);
          el.style.setProperty("--lk-tip", card.dataset.tip!);
        };
        cards.forEach((card) =>
          ScrollTrigger.create({
            trigger: card,
            containerAnimation: tween,
            start: "left 62%",
            end: "right 38%",
            onToggle: (self) => self.isActive && activate(card),
          }),
        );
        tr.querySelectorAll<HTMLElement>("[data-inner]").forEach((img) => {
          gsap.fromTo(
            img,
            { xPercent: -8 },
            { xPercent: 8, ease: "none", scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: "left right", end: "right left", scrub: true } },
          );
        });
        tr.querySelectorAll<HTMLElement>("[data-cap]").forEach((cap) => {
          gsap.fromTo(
            cap,
            { x: 80, opacity: 0.2 },
            { x: 0, opacity: 1, ease: "none", scrollTrigger: { trigger: cap, containerAnimation: tween, start: "left 95%", end: "left 55%", scrub: true } },
          );
        });
      });
      return () => {
        mm.revert();
        tr.querySelectorAll("[data-active]").forEach((c) => c.removeAttribute("data-active"));
        if (ribbon.current) ribbon.current.hidden = true;
      };
    },
    root,
  );

  return (
    <section
      ref={root}
      className={clsx("theme-ink relative overflow-hidden", className)}
      aria-labelledby="rail-title"
      style={first ? ({ "--lk-root": first.root, "--lk-tip": first.tip } as React.CSSProperties) : undefined}
    >
      {/* Desktop: a lock of fine strands across the photos' top edge, in the shade of the look in view */}
      <div ref={ribbon} hidden aria-hidden className="lk-ribbon pointer-events-none absolute inset-x-0 z-10 h-[170px] overflow-hidden phone:hidden!">
        <svg viewBox="0 0 3600 170" preserveAspectRatio="none" className="h-full w-[300vw] max-w-none will-change-transform">
          <defs>
            <linearGradient id="lk-base" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="720" y2="0" spreadMethod="reflect">
              <stop offset="0" className="lk-stop-root" />
              <stop offset="0.55" className="lk-stop-tip" />
              <stop offset="1" className="lk-stop-root" />
            </linearGradient>
            <filter id="lk-soft" x="-5%" y="-100%" width="110%" height="300%">
              <feGaussianBlur stdDeviation="6 5" />
            </filter>
            <linearGradient id="lk-hi" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="540" y2="0" spreadMethod="reflect">
              <stop offset="0" className="lk-stop-tip" />
              <stop offset="0.5" className="lk-stop-hi" />
              <stop offset="1" className="lk-stop-tip" />
            </linearGradient>
          </defs>
          <g />
        </svg>
      </div>
      <div className="flex min-h-[100svh] flex-col justify-center py-20 md:py-0 phone:min-h-0 phone:py-12">
        <div className="wrap mb-6 hidden phone:block">
          <p className="t-eyebrow mb-3 text-champagne">{eyebrow}</p>
          <p role="heading" aria-level={2} className="t-h1">
            {heading}
          </p>
        </div>
        <div
          ref={track}
          className="no-scrollbar flex snap-x snap-mandatory items-end gap-5 overflow-x-auto px-[var(--gutter)] md:w-max md:snap-none md:gap-[4vw] md:overflow-visible phone:w-auto phone:snap-mandatory phone:scroll-pl-[var(--gutter)] phone:items-start phone:gap-4 phone:overflow-x-auto"
        >
          <div className="flex w-[82vw] shrink-0 snap-start flex-col justify-end self-stretch pb-4 md:w-[34vw] phone:hidden">
            <p className="t-eyebrow mb-6 text-champagne">{eyebrow}</p>
            <h2 id="rail-title" className="t-h1">
              {heading}
            </h2>
          </div>
          {looks.map((l, i) => (
            <Link
              key={l.id}
              href={l.href}
              data-look
              data-root={l.shade.root}
              data-tip={l.shade.tip}
              data-cursor={cursorLabel}
              className="group w-[72vw] shrink-0 snap-start md:w-auto phone:mb-0! phone:w-[60vw] phone:max-w-[20rem]"
              style={{ marginBottom: i % 2 ? "0" : "6vh" }}
            >
              <div data-photo className="relative aspect-[3/4] overflow-hidden md:h-[62vh] md:w-auto phone:h-auto phone:w-full">
                <div data-inner className="absolute -inset-x-[10%] inset-y-0">
                  <Image src={l.image} alt={l.alt} fill sizes="(min-width: 768px) 40vw, 72vw" className="object-cover transition-transform duration-[1.4s] ease-[var(--ease-out-expo)] group-hover:scale-[1.04]" />
                </div>
                <span className="t-eyebrow absolute bottom-4 left-4 text-cream mix-blend-difference phone:bottom-auto phone:left-3 phone:top-3 phone:mix-blend-normal">Look {l.n}</span>
              </div>
              <div data-cap className="mt-5 flex items-baseline justify-between gap-6 phone:mt-3 phone:block">
                <p className="font-serif text-[clamp(1.8rem,2.6vw,2.8rem)] leading-none transition-[font-style] group-hover:italic phone:text-[1.3rem] phone:leading-tight">{l.title}</p>
                <div className="text-right phone:mt-0.5 phone:text-left">
                  <p className="text-[0.85rem] text-muted phone:text-[0.8rem]">{l.technique}</p>
                  {/* The shade card's swatch for this look; it pulses as the look reaches the middle */}
                  <p className="lk-swatch mt-1.5 inline-flex items-center gap-2 text-[0.72rem] uppercase tracking-[0.16em] text-cream/70 phone:mt-1 phone:text-[0.66rem]">
                    <span aria-hidden className="lk-dot h-2.5 w-2.5 rounded-full ring-1 ring-cream/25" style={{ background: `linear-gradient(160deg, ${l.shade.root}, ${l.shade.tip})` }} />
                    {l.shade.name}
                  </p>
                </div>
              </div>
            </Link>
          ))}
          <Link
            href={allHref}
            className="group flex aspect-[3/4] w-[60vw] shrink-0 snap-start flex-col items-center justify-center gap-6 rounded-full border border-line text-center transition-colors duration-700 hover:bg-cream hover:text-ink md:h-[48vh] md:w-auto phone:h-auto phone:w-[44vw] phone:max-w-[14rem] phone:self-center"
          >
            <span className="px-3 font-serif text-[clamp(2rem,3vw,3.2rem)] italic leading-none phone:text-[1.35rem]">{allLabel}</span>
            <span aria-hidden className="text-2xl transition-transform duration-700 group-hover:translate-x-2">→</span>
          </Link>
          <div className="w-px shrink-0 md:w-[4vw] phone:w-px" aria-hidden />
        </div>
      </div>
    </section>
  );
}
