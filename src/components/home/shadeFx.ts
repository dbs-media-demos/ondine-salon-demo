import type { ShadeCard as Scene } from "@/components/fx/hair/shadeScene";
import { fallBack, frameWatch, hasGpu, inTurn, onFallBack, stillsOnly, whenIdle } from "@/components/fx/live3d";

/**
 * Desktop only: the shade card's live 3D tresses. ShadeCard fetches this module with `await import()` only
 * after its desktop check, so a phone never downloads the 3D gate or any hair code. Built, compiled and drawn
 * once unseen while the browser is idle after the hero has started, then the canvas fades in over the still.
 * Too slow in its first 2 s on screen, and it fades back to the still (live3d.ts).
 */
export function startShades3D(
  el: HTMLElement,
  cv: HTMLCanvasElement,
  shades: { root: string; tip: string }[],
  start: number,
  setScene: (s: Scene | null) => void,
  setLive: (on: boolean) => void,
) {
  const abort = new AbortController();
  const cancelled = () => abort.signal.aborted;
  const off: (() => void)[] = [];
  let sc: Scene | undefined;
  let gone = 0;

  // The canvas fades back to the still (CSS, 0.7 s), then the renderer is freed
  const giveUp = () => {
    if (!sc || cancelled()) return;
    const dead = sc;
    dead.stop();
    off.forEach((f) => f());
    off.length = 0;
    setScene(null);
    setLive(false);
    gone = window.setTimeout(() => {
      dead.dispose();
      if (sc === dead) sc = undefined;
    }, 800);
  };

  void inTurn(async () => {
    if (!(await whenIdle(abort.signal)) || stillsOnly() || !hasGpu()) return;
    performance.mark("3d:shades:start");
    try {
      const { createShades } = await import("@/components/fx/hair/shadeScene");
      if (cancelled()) return;
      const watch = frameWatch((ok) => {
        performance.mark(`3d:shades:${ok ? "smooth" : "slow"}`);
        if (!ok) fallBack("shades");
      });
      sc = await createShades(cv, { shades: shades, watch });
      if (cancelled()) return sc.dispose();
    } catch {
      return; // no WebGL, or no real graphics chip: the still stays
    }
    const live = sc;
    setScene(live);
    live.select(start);
    off.push(onFallBack(giveUp));
    // Drawn once already: the canvas fades in now, wherever the card is, and runs once it's on screen
    performance.mark("3d:shades:live");
    setLive(true);

    let onScreen = false;
    const sync = () => live.setVisible(onScreen && document.visibilityState === "visible");
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      sync();
    });
    io.observe(el);
    const ro = new ResizeObserver(() => live.resize());
    ro.observe(cv);
    let lastY = window.scrollY;
    const onScroll = () => {
      live.stir(window.scrollY - lastY);
      lastY = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", sync);
    off.push(() => {
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", sync);
    });
  });

  return () => {
    abort.abort();
    window.clearTimeout(gone);
    off.forEach((f) => f());
    sc?.dispose();
    setScene(null);
  };
}
