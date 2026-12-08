import type { RefObject } from "react";
import type { HeroHair, HeroState } from "@/components/fx/hair/heroScene";
import type { Lock2D, LockState } from "@/components/fx/hair/lock2d";
import { fallBack, frameWatch, hasGpu, inTurn, onFallBack, stillsOnly, whenIdle } from "@/components/fx/live3d";
import { prefersReducedMotion } from "@/lib/motion";
import { whenLoaderDone } from "@/lib/loader";

/**
 * Desktop only: the hero's live hair (/) and its canvas-2D lock (/v2). HeroMasthead fetches this module with
 * `await import()` only after its own desktop check, so none of the hair code (not even the 3D gate in
 * live3d.ts) is in a phone's bundle.
 *
 * The 3D: the server HTML carries a still rendered from this scene (scripts/render-hair-stills.mjs). Once the
 * page has loaded and gone idle, the scene's code is fetched, built, compiled and drawn once unseen; only then
 * do both canvases fade in over the still and the lock pours in over the masthead. If its first 2 s on screen
 * run under ~45 fps, the canvases fade back to the still and the renderer is freed (live3d.ts). Frames are
 * drawn only while the hero is on screen and the tab is visible.
 */
export function startHero3D(
  o: {
    root: HTMLElement;
    back: HTMLCanvasElement;
    front: HTMLCanvasElement;
    state: RefObject<HeroState>;
    origin: { x: number; y: number };
    named: boolean;
  },
  setOn: (on: boolean) => void,
) {
  const { root, back, front } = o;
  const abort = new AbortController();
  const cancelled = () => abort.signal.aborted;
  let h: HeroHair | undefined;
  const off: (() => void)[] = [];
  let release = () => {};
  let gone = 0;

  // The canvases fade back to the still (CSS, 1 s), then the renderer is freed
  const giveUp = () => {
    if (!h || cancelled()) return;
    const scene = h;
    scene.stop();
    off.forEach((f) => f());
    off.length = 0;
    setOn(false);
    release();
    gone = window.setTimeout(() => {
      scene.dispose();
      if (h === scene) h = undefined;
    }, 1100);
  };

  // The next scene down the page warms up only once this one has passed its first 2 s on screen (or 5 s on)
  void inTurn(async () => {
    if (!(await whenIdle(abort.signal, 1200)) || stillsOnly() || !hasGpu()) return;
    performance.mark("3d:hero:start");
    try {
      const { createHeroHair } = await import("@/components/fx/hair/heroScene");
      if (cancelled()) return;
      const watch = frameWatch((ok) => {
        performance.mark(`3d:hero:${ok ? "smooth" : "slow"}`);
        if (!ok) fallBack("hero");
        release();
      });
      h = await createHeroHair({ back, front, origin: o.origin, named: o.named, state: () => o.state.current, watch });
      if (cancelled()) return h.dispose();
    } catch {
      return; // no WebGL, or no real graphics chip: the still stays
    }
    const scene = h;
    const turn = new Promise<void>((resolve) => (release = resolve));
    const t = window.setTimeout(release, 5000);
    off.push(() => window.clearTimeout(t), onFallBack(giveUp));
    scene.onReady(() => {
      if (cancelled() || !h) return;
      performance.mark("3d:hero:live");
      setOn(true);
      // A preview's logo loader may still cover the page: the lock pours in as it lifts
      off.push(whenLoaderDone(() => scene.intro()));
    });

    let onScreen = true;
    const sync = () => scene.setVisible(onScreen && document.visibilityState === "visible");
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      sync();
    });
    io.observe(root);
    const ro = new ResizeObserver(() => scene.resize());
    ro.observe(root);
    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      scene.setPointer(x * 2 - 1, y * 2 - 1, x >= 0 && x <= 1 && y >= 0 && y <= 1);
    };
    const onLeave = () => scene.setPointer(0, 0, false);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", sync);
    off.push(() => {
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", sync);
    });
    await turn;
  });

  return () => {
    abort.abort();
    release();
    window.clearTimeout(gone);
    off.forEach((f) => f());
    h?.dispose();
  };
}

/**
 * /v2: the lock of hair drawn in canvas 2D (fx/hair/lock2d.ts), no three.js and no WebGL anywhere. It lays
 * itself across the masthead; reduced motion gets it drawn once, at rest.
 */
export function startHeroLock(
  o: { root: HTMLElement; front: HTMLCanvasElement; shadow: HTMLCanvasElement; state: RefObject<LockState> },
  setOn: (on: boolean) => void,
) {
  const { root, front, shadow } = o;
  const abort = new AbortController();
  const off: (() => void)[] = [];
  let lock: Lock2D | undefined;

  void (async () => {
    if (!(await whenIdle(abort.signal, 300))) return;
    const { createLock2D, toViewBox } = await import("@/components/fx/hair/lock2d");
    if (abort.signal.aborted) return;
    const still = prefersReducedMotion();
    const l = createLock2D({ front, shadow, state: () => o.state.current, still });
    lock = l;
    setOn(true);
    // A preview's logo loader may still cover the page: the lock lays itself down as it lifts
    off.push(whenLoaderDone(() => l.intro()));

    let onScreen = true;
    const sync = () => l.setVisible(onScreen && document.visibilityState === "visible");
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      sync();
    });
    io.observe(root);
    const ro = new ResizeObserver(() => l.resize());
    ro.observe(root);
    document.addEventListener("visibilitychange", sync);
    off.push(() => {
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", sync);
    });
    if (still) return;
    const onMove = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      const p = toViewBox(r, e.clientX, e.clientY);
      l.setPointer(p.x, p.y, e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
    };
    const onLeave = () => l.setPointer(800, 500, false);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    off.push(() => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    });
  })();

  return () => {
    abort.abort();
    off.forEach((f) => f());
    lock?.dispose();
  };
}
