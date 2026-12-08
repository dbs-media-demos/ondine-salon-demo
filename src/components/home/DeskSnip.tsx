"use client";

import { useEffect, useId, useRef } from "react";
import clsx from "clsx";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * Desktop (1024 px+ with a mouse): a single fine copper hair runs across the section, and as it comes into
 * view a pair of scissors glides along it and snips it once; the cut end drops away. CSS only (transform and
 * opacity), started once by an IntersectionObserver. Under reduced motion the scissors never show: just the
 * hair. Phones keep their own SnipRule above the price list.
 */
export function DeskSnip({ className }: { className?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const grad = `dsnip-${useId().replace(/:/g, "")}`;

  useEffect(() => {
    const node = el.current;
    if (!node || prefersReducedMotion() || !window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)").matches) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        node.classList.add("dsnip-go");
      },
      { rootMargin: "0px 0px -22% 0px", threshold: 1 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const hair = (
    <svg viewBox="0 0 1000 24" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
      <path
        d="M0 13 C90 9 170 15 260 12 S430 8 520 12 S700 17 790 12 S930 9 1000 11"
        fill="none"
        stroke={`url(#${grad})`}
        strokeWidth="1.4"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );

  return (
    <div ref={el} aria-hidden className={clsx("dsnip relative hidden h-10 text-wine lg:block phone:hidden!", className)}>
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id={grad} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#5a1a29" stopOpacity="0.55" />
            <stop offset="0.35" stopColor="#9a3d16" />
            <stop offset="0.7" stopColor="#c6a08a" />
            <stop offset="1" stopColor="#9a3d16" stopOpacity="0.8" />
          </linearGradient>
        </defs>
      </svg>
      <div className="dsnip-head absolute inset-0">{hair}</div>
      <div className="dsnip-tail absolute inset-0">{hair}</div>
      <svg viewBox="0 0 32 20" className="dsnip-scissors absolute left-0 top-1/2 h-10 w-16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <g className="dsnip-blade-a">
          <circle cx="4.6" cy="15" r="3" />
          <path d="M7.2 13.4 L29 3.6" />
        </g>
        <g className="dsnip-blade-b">
          <circle cx="4.6" cy="5" r="3" />
          <path d="M7.2 6.6 L29 16.4" />
        </g>
      </svg>
    </div>
  );
}
