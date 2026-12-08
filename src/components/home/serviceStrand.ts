/**
 * The services index's loose hair (desktop only, fetched on the first hover). One copper strand, a chain of
 * points with a little gravity: while the cursor moves it hangs from under the floating photo and trails it;
 * when the cursor rests on a row it lets go, drifts down and settles along that row's rule, under the
 * service's name. Canvas 2D, drawn only while something moves, and it fades out when the cursor leaves.
 */
export type StrandState = {
  /** Where the hair hangs from (under the photo), in the host's pixels. */
  anchor: { x: number; y: number };
  /** The row rule to lie along, or null while it trails the photo. */
  rest: { x: number; y: number } | null;
  /** The cursor is over the index. */
  on: boolean;
};

const N = 30;
const SEG = 10;

export function createStrand(canvas: HTMLCanvasElement, host: HTMLElement, state: () => StrandState) {
  const ctx = canvas.getContext("2d")!;
  const px = new Float32Array(N), py = new Float32Array(N), ox = new Float32Array(N), oy = new Float32Array(N);
  let dpr = 1;
  let raf = 0;
  let alpha = 0;
  let placed = false;
  let restMix = 0;
  let quiet = 0;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(host.clientWidth * dpr);
    canvas.height = Math.round(host.clientHeight * dpr);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  const place = (x: number, y: number) => {
    for (let i = 0; i < N; i++) {
      px[i] = ox[i] = x - i * 1.5;
      py[i] = oy[i] = y + i * SEG * 0.9;
    }
    placed = true;
  };

  const step = () => {
    const s = state();
    if (!placed) place(s.anchor.x, s.anchor.y);
    alpha += ((s.on ? 1 : 0) - alpha) * 0.12;
    // Gone: next time it hangs fresh from the photo
    if (!s.on && alpha < 0.01) placed = false;
    restMix += ((s.rest ? 1 : 0) - restMix) * 0.05;
    const settling = restMix > 0.02;
    let energy = 0;
    for (let i = 0; i < N; i++) {
      const vx = (px[i] - ox[i]) * 0.93;
      const vy = (py[i] - oy[i]) * 0.93;
      ox[i] = px[i];
      oy[i] = py[i];
      px[i] += vx;
      py[i] += vy + 0.32 * (1 - restMix);
      if (s.rest && settling) {
        // Lie along the rule, with a hair's slight wave
        const tx = s.rest.x + i * SEG * 0.98;
        const ty = s.rest.y - 2 + Math.sin(i * 0.55) * 1.6;
        const k = 0.06 * restMix;
        px[i] += (tx - px[i]) * k;
        py[i] += (ty - py[i]) * k;
      }
      energy += vx * vx + vy * vy;
    }
    // Hangs from the photo unless it is settling
    const pin = 1 - restMix;
    px[0] += (s.anchor.x - px[0]) * pin;
    py[0] += (s.anchor.y - py[0]) * pin;
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i < N - 1; i++) {
        const dx = px[i + 1] - px[i];
        const dy = py[i + 1] - py[i];
        const d = Math.hypot(dx, dy) || 1;
        const diff = ((d - SEG) / d) * 0.5;
        const w0 = i === 0 && pin > 0.5 ? 0 : 1;
        const w1 = w0 ? 1 : 2;
        px[i] += dx * diff * w0;
        py[i] += dy * diff * w0;
        px[i + 1] -= dx * diff * w1;
        py[i + 1] -= dy * diff * w1;
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    if (alpha > 0.01) {
      const path = new Path2D();
      path.moveTo(px[0], py[0]);
      for (let i = 1; i < N - 1; i++) path.quadraticCurveTo(px[i], py[i], (px[i] + px[i + 1]) / 2, (py[i] + py[i + 1]) / 2);
      path.lineTo(px[N - 1], py[N - 1]);
      const g = ctx.createLinearGradient(px[0], py[0], px[N - 1], py[N - 1]);
      g.addColorStop(0, "#5a1a29");
      g.addColorStop(0.35, "#9a3d16");
      g.addColorStop(0.8, "#c98a55");
      g.addColorStop(1, "rgba(201,138,85,0.2)");
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // A faint shadow on the paper, then the hair, then its sheen
      ctx.save();
      ctx.translate(0, 3 + 3 * (1 - restMix));
      ctx.strokeStyle = "rgba(15,11,12,0.13)";
      ctx.lineWidth = 2.2;
      ctx.stroke(path);
      ctx.restore();
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.7;
      ctx.stroke(path);
      ctx.strokeStyle = "rgba(255,226,196,0.45)";
      ctx.lineWidth = 0.5;
      ctx.translate(0, -0.5);
      ctx.stroke(path);
    }
    // Stop drawing once it has faded out, or lies still on its rule
    quiet = energy < 0.02 && (alpha < 0.01 || restMix > 0.97) ? quiet + 1 : 0;
    raf = quiet > 30 ? 0 : requestAnimationFrame(step);
  };

  return {
    wake() {
      quiet = 0;
      if (!raf) raf = requestAnimationFrame(step);
    },
    dispose() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
    },
  };
}
