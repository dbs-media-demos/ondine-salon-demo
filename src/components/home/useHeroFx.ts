"use client";

import { useEffect, useState, type RefObject } from "react";
import type { HeroState } from "@/components/fx/hair/heroScene";
import { mayRun3D, PHONE_QUERY } from "@/lib/motion";

/**
 * The hero's hair over the still: live 3D on / (desktop with a mouse), the canvas-2D lock on /v2 (desktop).
 * Everything that draws it, the 3D gate included, lives in ./heroFx, fetched with `await import()` only once
 * this desktop check has passed: a phone downloads none of it. Returns whether the canvases are showing.
 */
export function useHeroFx(o: {
  kind: "3d" | "2d";
  root: RefObject<HTMLElement | null>;
  back: RefObject<HTMLCanvasElement | null>;
  front: RefObject<HTMLCanvasElement | null>;
  state: RefObject<HeroState>;
  origin: { x: number; y: number };
  named: boolean;
}) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const root = o.root.current;
    const back = o.back.current;
    const front = o.front.current;
    if (!root || !back || !front) return;
    if (o.kind === "3d" ? !mayRun3D() : window.matchMedia(PHONE_QUERY).matches) return;
    let stop: (() => void) | undefined;
    let dead = false;
    void import("./heroFx").then((m) => {
      if (dead) return;
      stop =
        o.kind === "3d"
          ? m.startHero3D({ root, back, front, state: o.state, origin: o.origin, named: o.named }, setOn)
          : m.startHeroLock({ root, front, shadow: back, state: o.state }, setOn);
    });
    return () => {
      dead = true;
      stop?.();
    };
    // Mounted once; the props never change for a mounted hero
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return on;
}
