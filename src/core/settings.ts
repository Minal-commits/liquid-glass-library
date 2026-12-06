/*
  One set of glass settings for every surface on the page. Most values are multipliers on each
  surface's own look (1 = as designed), so a button and a sidebar keep their difference when you
  turn the frost up. The ones CSS needs are also written as variables on <html>, so CSS-only
  parts follow without re-rendering.

  Nothing is saved unless you call persistGlassSettings().
*/

export type GlassSettings = {
  /** × how thick the glass is (bend strength) */
  thickness: number;
  /** × how wide the curved rim is */
  edge: number;
  /** index of refraction (1 = no bend, glass ≈ 1.5) */
  bend: number;
  /** × the colour split at the rim */
  rainbow: number;
  /** × blur behind the glass */
  frost: number;
  /** × the rim light */
  shine: number;
  /** × colour saturation behind the glass */
  vivid: number;
  /** 0 … 0.6 darkens what's behind */
  shade: number;
  /** 0 … 0.6 how much colour the glass has */
  tintAmount: number;
  /** that colour */
  tint: string;
  /** × the touch light */
  light: number;
};

export const GLASS_DEFAULTS: Readonly<GlassSettings> = Object.freeze({
  thickness: 1,
  edge: 1,
  bend: 1.5,
  rainbow: 1,
  frost: 1,
  shine: 1,
  vivid: 1,
  shade: 0,
  tintAmount: 0,
  tint: "#ffffff",
  light: 1,
});

let state: GlassSettings = { ...GLASS_DEFAULTS };
let storageKey: string | null = null;
const listeners = new Set<() => void>();

function writeCss(s: GlassSettings) {
  if (typeof document === "undefined") return;
  const r = document.documentElement.style;
  r.setProperty("--lg-g-frost", String(s.frost));
  r.setProperty("--lg-g-vivid", String(s.vivid));
  r.setProperty("--lg-g-shade", String(s.shade));
  r.setProperty("--lg-g-tint", s.tint);
  r.setProperty("--lg-g-tint-amt", `${Math.round(s.tintAmount * 100)}%`);
  r.setProperty("--lg-g-light", String(s.light));
}

function emit() {
  writeCss(state);
  if (storageKey) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* private mode, quota … */
    }
  }
  listeners.forEach((l) => l());
}

/** The current settings. */
export const getGlassSettings = (): GlassSettings => state;

/** Change some settings; every surface on the page follows. */
export function setGlassSettings(patch: Partial<GlassSettings>) {
  state = { ...state, ...patch };
  emit();
}

/** Back to the defaults. */
export function resetGlassSettings() {
  state = { ...GLASS_DEFAULTS };
  emit();
}

/** Remember the settings in localStorage under `key`, and load what was saved there. */
export function persistGlassSettings(key = "liquidglass-settings") {
  if (typeof window === "undefined" || storageKey === key) return;
  storageKey = key;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (saved && typeof saved === "object") {
      state = { ...GLASS_DEFAULTS, ...saved };
      emit();
    }
  } catch {
    /* ignore broken JSON */
  }
}

/** Listen for changes. Returns an unsubscribe function. */
export function subscribeGlassSettings(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const isGlassDefault = (s: GlassSettings) =>
  (Object.keys(GLASS_DEFAULTS) as (keyof GlassSettings)[]).every((k) => s[k] === GLASS_DEFAULTS[k]);
