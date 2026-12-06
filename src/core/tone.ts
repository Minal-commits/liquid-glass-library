/*
  Adaptive tone, the way iOS does it: glass has no colour of its own, so whatever sits on it
  picks light or dark from what's underneath.

  Every so often each watched surface looks at what's under it. It finds the content below a
  few points along its middle (skipping other glass), reads its brightness (a photo's pixels, or
  a solid background colour) and averages them. Then it sets data-tone="light" | "dark" on
  itself, with a gap between the two so it doesn't flicker on an edge. CSS does the rest.

  Photos are read through a CORS request: images from servers that don't allow it are skipped.
*/

// things that float, and so are never "underneath"
const SKIP = ".lg, .lg-tabbar, .lg-defs, [data-tone-skip]";
// glass leans to a white label, like iOS: dark text only over things that are clearly light
export const TONE_DARK_BELOW = 0.6;
export const TONE_LIGHT_ABOVE = 0.72;
const EVERY = 140; // ms

export type Tone = "light" | "dark";

// --- photos: a tiny copy of each one, as perceived lightness (0–1) per pixel ---

type Pix = { w: number; h: number; L: Float32Array };
const photos = new Map<string, Pix | "loading" | "failed">();

const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Perceived lightness (CIE L*, 0–1) of an sRGB colour. */
export const lightness = (r: number, g: number, b: number) => {
  const Y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return Y <= 0.008856 ? (Y * 903.3) / 100 : (116 * Math.cbrt(Y) - 16) / 100;
};

function photo(url: string): Pix | null {
  const got = photos.get(url);
  if (got) return typeof got === "string" ? null : got;
  photos.set(url, "loading");
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  img.onload = () => {
    const w = 32;
    const h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return photos.set(url, "failed");
    ctx.drawImage(img, 0, 0, w, h);
    try {
      const d = ctx.getImageData(0, 0, w, h).data;
      const L = new Float32Array(w * h);
      for (let i = 0; i < L.length; i++) L[i] = lightness(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
      photos.set(url, { w, h, L });
    } catch {
      photos.set(url, "failed"); // the server didn't allow reading it back
    }
  };
  img.onerror = () => photos.set(url, "failed");
  return null;
}

// "rgba(0, 0, 0, 0.45) 40%" stops of a top-to-bottom black shade, as [position, alpha]
function shade(bg: string): [number, number][] | null {
  const g = bg.match(/linear-gradient\(([^()]*(\([^()]*\)[^()]*)*)\)/);
  if (!g || !/rgba?\(0, 0, 0/.test(g[1])) return null;
  const stops = [...g[1].matchAll(/rgba?\(0, 0, 0(?:, ([\d.]+))?\)(?: ([\d.]+)%)?/g)];
  return stops.map((m, i) => [m[2] ? +m[2] / 100 : i / Math.max(1, stops.length - 1), m[1] ? +m[1] : 1]);
}
function shadeAt(stops: [number, number][], y: number) {
  if (y <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [p0, a0] = stops[i - 1];
    const [p1, a1] = stops[i];
    if (y <= p1) return a0 + ((a1 - a0) * (y - p0)) / Math.max(1e-6, p1 - p0);
  }
  return stops[stops.length - 1][1];
}

// lightness of one element's background at a point; null if it has none to speak of,
// undefined if it's a photo that hasn't loaded yet (don't look through it at what's behind)
function lightnessOf(el: Element, x: number, y: number): number | null | undefined {
  const cs = getComputedStyle(el);
  const bg = cs.backgroundImage;
  const url = bg.match(/url\("?([^")]+)"?\)/)?.[1];
  if (url && !url.startsWith("data:")) {
    const p = photo(url);
    if (p) {
      // assumes background-size: cover, centred
      const r = el.getBoundingClientRect();
      const s = Math.max(r.width / p.w, r.height / p.h);
      const u = (x - r.left - (r.width - p.w * s) / 2) / (p.w * s);
      const v = (y - r.top - (r.height - p.h * s) / 2) / (p.h * s);
      const px = Math.min(p.w - 1, Math.max(0, Math.floor(u * p.w)));
      const py = Math.min(p.h - 1, Math.max(0, Math.floor(v * p.h)));
      let L = p.L[py * p.w + px];
      const st = shade(bg);
      if (st) L *= 1 - shadeAt(st, (y - r.top) / r.height);
      return L;
    }
    if (photos.get(url) === "loading") return undefined;
  }
  const m = cs.backgroundColor.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
  if (m && (m[4] === undefined || +m[4] > 0.5)) return lightness(+m[1], +m[2], +m[3]);
  return null;
}

/** Average lightness (0–1) of what's under the element, or null if nothing could be read. */
export function sampleUnder(self: HTMLElement): number | null {
  const r = self.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  let sum = 0;
  let n = 0;
  for (const fx of [0.12, 0.31, 0.5, 0.69, 0.88]) {
    const x = r.left + r.width * fx;
    const y = r.top + r.height / 2;
    for (const el of document.elementsFromPoint(x, y)) {
      if (self.contains(el) || el.closest(SKIP)) continue;
      const L = lightnessOf(el, x, y);
      if (L === undefined) break;
      if (L === null) continue;
      sum += L;
      n++;
      break;
    }
  }
  return n ? sum / n : null;
}

// One shared clock for every surface on the page
const live = new Set<HTMLElement>();
let timer = 0;
function tick() {
  for (const el of live) {
    const L = sampleUnder(el);
    if (L === null) continue;
    const was = el.dataset.tone;
    const next = L < TONE_DARK_BELOW ? "dark" : L > TONE_LIGHT_ABOVE ? "light" : (was ?? (L < 0.5 ? "dark" : "light"));
    if (next !== was) el.dataset.tone = next;
  }
  timer = live.size ? window.setTimeout(tick, EVERY) : 0;
}

/**
 * Keep data-tone on the element in step with what's underneath it, while it's on screen.
 * Returns a function that stops watching.
 */
export function watchTone(el: HTMLElement): () => void {
  if (typeof IntersectionObserver === "undefined") return () => {};
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) live.add(el);
    else live.delete(el);
    if (live.size && !timer) timer = window.setTimeout(tick, 0);
  });
  io.observe(el);
  return () => {
    io.disconnect();
    live.delete(el);
  };
}
