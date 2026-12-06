/*
  Liquid Glass, done with optics instead of guesses.

  Model: the button is a slab of glass lying on the page. Seen in cross-section, its edge is a
  rounded "bezel" that rises from 0 at the rim to full height a little way in, then stays flat.
  For every pixel we:
    1. find how far it is from the rim (signed distance to a rounded rectangle) and the rim's normal,
    2. read the height and slope of the bezel there,
    3. send a ray straight down from the viewer, bend it at the glass surface with Snell's law
       (n1 sin θ1 = n2 sin θ2), and follow it down through the glass to the page,
    4. the sideways distance it travels is how far that pixel should sample the background from.
  The flat middle doesn't bend light, so it stays clear; the rim magnifies and bends, like real glass.

  The result is written into an image (red = x shift, green = y shift) that an SVG
  feDisplacementMap uses on the backdrop. A second image holds the specular highlight,
  computed from the same surface normals and a light direction.

  Everything here draws into <canvas>, so call it in the browser only (effects, event handlers).
*/

export type LensOptions = {
  /** width of the curved rim, px */
  bezel: number;
  /** glass thickness at the top of the rim, px */
  height: number;
  /** index of refraction (glass ≈ 1.5) */
  ior: number;
  /** corner radius, px (default: a capsule, h / 2) */
  radius?: number;
};

// Bezel profile, t = 0 at the rim … 1 where the top turns flat.
// A "convex squircle": steep at the very edge, flattening smoothly, like Apple's glass.
const surface = (t: number) => Math.pow(1 - Math.pow(1 - t, 4), 1 / 4);

/* Sideways displacement (px, toward the centre) for each point across the bezel */
function refractionProfile({ bezel, height, ior }: LensOptions, samples = 256) {
  const out = new Float32Array(samples);
  const eta = 1 / ior; // air → glass
  for (let i = 0; i < samples; i++) {
    const t = Math.min(i / (samples - 1), 0.999);
    const e = 1e-3;
    // slope of the surface, in px of height per px of width
    const slope = ((surface(Math.min(1, t + e)) - surface(Math.max(0, t - e))) / (2 * e)) * (height / bezel);
    // surface normal in the cross-section (x points to the centre, y points up)
    const nl = Math.hypot(slope, 1);
    const nx = -slope / nl;
    const ny = 1 / nl;
    // incoming ray straight down: I = (0, -1); cos θ1 = -I·n = ny
    const cos1 = ny;
    const k = 1 - eta * eta * (1 - cos1 * cos1);
    if (k < 0) continue; // total internal reflection (never happens going into glass)
    // refracted ray: T = η I + (η cos θ1 − √k) n
    const c = eta * cos1 - Math.sqrt(k);
    const tx = c * nx;
    const ty = -eta + c * ny;
    // follow T down through the glass (its height here) to the page underneath
    const depth = height * surface(t);
    out[i] = (tx / -ty) * depth;
  }
  return out;
}

/* Signed distance to a capsule / rounded rect centred in w×h, and the outward normal */
function roundedRect(px: number, py: number, w: number, h: number, r: number) {
  const qx = Math.abs(px - w / 2) - (w / 2 - r);
  const qy = Math.abs(py - h / 2) - (h / 2 - r);
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const outside = Math.hypot(ox, oy);
  const dist = outside + Math.min(Math.max(qx, qy), 0) - r; // < 0 inside
  let nx: number;
  let ny: number;
  if (ox > 0 || oy > 0) {
    nx = ox / (outside || 1);
    ny = oy / (outside || 1);
  } else if (qx > qy) {
    nx = 1;
    ny = 0;
  } else {
    nx = 0;
    ny = 1;
  }
  return { dist, nx: nx * Math.sign(px - w / 2 || 1), ny: ny * Math.sign(py - h / 2 || 1) };
}

export type LensMaps = {
  displacement: string; // data URL for feImage
  scale: number; // feDisplacementMap scale that matches the encoding
  width: number;
  height: number;
};

/* The displacement image for a w×h capsule */
export function lensMaps(w: number, h: number, opts: LensOptions): LensMaps {
  const r = Math.min(opts.radius ?? h / 2, w / 2, h / 2);
  const prof = refractionProfile(opts);
  let max = 0;
  for (const v of prof) max = Math.max(max, Math.abs(v));
  max = max || 1;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  const d = img.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const { dist, nx, ny } = roundedRect(x + 0.5, y + 0.5, w, h, r);
      const inside = -dist; // px from the rim
      let dx = 0;
      let dy = 0;
      if (inside > 0 && inside < opts.bezel) {
        const t = inside / opts.bezel;
        const s = prof[Math.round(t * (prof.length - 1))];
        // sample from further in (toward the centre): that's what magnifies the rim
        dx = -nx * s;
        dy = -ny * s;
      }
      const i = (y * w + x) * 4;
      // feDisplacementMap: offset = scale × (channel − 0.5), so encode ±max around 128
      d[i] = Math.round(128 + (dx / max) * 127);
      d[i + 1] = Math.round(128 + (dy / max) * 127);
      d[i + 2] = 128;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { displacement: canvas.toDataURL(), scale: max * 2, width: w, height: h };
}

/*
  Specular highlight from the same surface: light coming from direction (lx, ly) in the page
  (and from above). Bright where the rim faces the light, plus the opposite edge, like the
  light that bounces inside real glass and exits on the far side.
*/
export function specularMap(w: number, h: number, opts: LensOptions, lx: number, ly: number, strength = 1) {
  const r = Math.min(opts.radius ?? h / 2, w / 2, h / 2);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const ll = Math.hypot(lx, ly) || 1;
  const Lx = lx / ll;
  const Ly = ly / ll;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const { dist, nx, ny } = roundedRect(x + 0.5, y + 0.5, w, h, r);
      const inside = -dist;
      let a = 0;
      if (inside > 0 && inside < opts.bezel) {
        const t = inside / opts.bezel;
        const e = 1e-3;
        const slope = (surface(Math.min(1, t + e)) - surface(Math.max(0, t - e))) / (2 * e);
        const tilt = Math.min(1, slope / 6); // how steep the surface is here (0 flat … 1 steep)
        const facing = nx * Lx + ny * Ly; // −1 … 1: does this part of the rim face the light?
        const direct = Math.pow(Math.max(0, facing), 3) * tilt; // light hitting the near rim
        const exit = Math.pow(Math.max(0, -facing), 4) * tilt * 0.55; // light leaving the far rim
        const rim = inside < 1.2 ? 0.35 : 0; // hairline at the very edge
        a = Math.min(1, direct + exit + rim * (0.4 + 0.6 * Math.abs(facing)));
      }
      const i = (y * w + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = 255;
      d[i + 3] = Math.round(a * 235 * strength);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/*
  Glass of any shape, for liquid morphs. The shape is a signed distance field (negative inside),
  so two capsules can be joined with a smooth minimum: as they move apart a neck forms between
  them, thins out and snaps, like a drop pulling away from a puddle. (Apple does the same thing
  with GlassEffectContainer: glass shapes closer than its spacing blend into one.)

  Draws three images for one frame: the displacement map (same encoding as lensMaps), an alpha
  mask of the shape (to clip the backdrop), and the "skin": tint, rim light and hairline edge.
*/
export type Field = (x: number, y: number) => number;

const profiles = new Map<string, { prof: Float32Array; max: number }>();
function profileFor(o: LensOptions) {
  const key = `${o.bezel}|${o.height}|${o.ior}`;
  let p = profiles.get(key);
  if (!p) {
    const prof = refractionProfile(o);
    let max = 0;
    for (const v of prof) max = Math.max(max, Math.abs(v));
    p = { prof, max: max || 1 };
    profiles.set(key, p);
  }
  return p;
}

export const capsuleSDF = (x: number, y: number, x0: number, x1: number, cy: number, r: number) => {
  // a capsule from x0 to x1, radius r; shorter than 2r becomes a smaller circle
  const len = x1 - x0;
  const rr = Math.max(0.5, Math.min(r, len / 2));
  const cx = Math.max(x0 + rr, Math.min(x1 - rr, x));
  return Math.hypot(x - cx, y - cy) - rr;
};

// smooth minimum: k = how far apart two shapes can be and still melt into one
export const smin = (a: number, b: number, k: number) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

type FieldCanvases = { disp: HTMLCanvasElement; mask: HTMLCanvasElement; skin: HTMLCanvasElement };
const fieldCanvases = new WeakMap<object, FieldCanvases>();

export function fieldMaps(
  owner: object, // reuses canvases per owner
  w: number,
  h: number,
  field: Field,
  opts: LensOptions,
  tint: [number, number, number, number], // rgb 0-255, alpha 0-1
  res = 1, // pixels per CSS px (2 on retina screens, for crisp edges)
) {
  let c = fieldCanvases.get(owner);
  if (!c) {
    const mk = () => document.createElement("canvas");
    c = { disp: mk(), mask: mk(), skin: mk() };
    fieldCanvases.set(owner, c);
  }
  const cw = Math.round(w * res);
  const ch = Math.round(h * res);
  for (const cv of [c.disp, c.mask, c.skin]) {
    if (cv.width !== cw) cv.width = cw;
    if (cv.height !== ch) cv.height = ch;
  }
  const { prof, max } = profileFor(opts);
  const dctx = c.disp.getContext("2d")!;
  const mctx = c.mask.getContext("2d")!;
  const sctx = c.skin.getContext("2d")!;
  const D = dctx.createImageData(cw, ch);
  const M = mctx.createImageData(cw, ch);
  const S = sctx.createImageData(cw, ch);
  const dd = D.data;
  const md = M.data;
  const sd = S.data;
  const [tr, tg, tb, ta] = tint;
  const Lx = -0.7071; // light from the top left
  const Ly = -0.7071;

  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const px = (x + 0.5) / res;
      const py = (y + 0.5) / res;
      const d = field(px, py);
      const i = (y * cw + x) * 4;
      dd[i] = 128;
      dd[i + 1] = 128;
      dd[i + 2] = 128;
      dd[i + 3] = 255;
      const inside = -d;
      const cov = Math.max(0, Math.min(1, inside * res + 0.5)); // anti-aliased edge
      if (cov <= 0) continue;
      md[i] = md[i + 1] = md[i + 2] = 255;
      md[i + 3] = Math.round(cov * 255);

      let spec = 0;
      if (inside > 0 && inside < opts.bezel) {
        // outward normal = gradient of the field
        let nx = field(px + 0.5, py) - field(px - 0.5, py);
        let ny = field(px, py + 0.5) - field(px, py - 0.5);
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl;
        ny /= nl;
        const t = inside / opts.bezel;
        const s = prof[Math.round(t * (prof.length - 1))];
        dd[i] = Math.round(128 + ((-nx * s) / max) * 127);
        dd[i + 1] = Math.round(128 + ((-ny * s) / max) * 127);
        const e = 1e-3;
        const slope = (surface(Math.min(1, t + e)) - surface(Math.max(0, t - e))) / (2 * e);
        const tilt = Math.min(1, slope / 6);
        const facing = nx * Lx + ny * Ly;
        spec = Math.pow(Math.max(0, facing), 3) * tilt + Math.pow(Math.max(0, -facing), 4) * tilt * 0.55;
        if (inside < 1.2) spec += 0.3 * (0.4 + 0.6 * Math.abs(facing)); // hairline edge
        spec = Math.min(1, spec * 0.9);
      }
      // tint under the light: white highlight over the tint colour
      const a = 1 - (1 - ta) * (1 - spec);
      const mix = a > 0 ? spec / a : 0;
      sd[i] = Math.round(tr + (255 - tr) * mix);
      sd[i + 1] = Math.round(tg + (255 - tg) * mix);
      sd[i + 2] = Math.round(tb + (255 - tb) * mix);
      sd[i + 3] = Math.round(a * cov * 255);
    }
  }
  dctx.putImageData(D, 0, 0);
  mctx.putImageData(M, 0, 0);
  sctx.putImageData(S, 0, 0);
  return {
    displacement: c.disp.toDataURL(),
    mask: c.mask.toDataURL(),
    skin: c.skin.toDataURL(),
    maskCanvas: c.mask,
    scale: max * 2,
  };
}
