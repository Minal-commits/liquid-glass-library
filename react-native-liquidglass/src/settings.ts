import { useSyncExternalStore } from "react";

/*
  One set of glass settings for every surface in the app. Most values are multipliers on each
  surface's own look (1 = as designed), so a button and a card keep their difference when you
  turn the frost up. Change them with setGlassSettings() and every surface follows.

  They shape the drawn glass (lens, blur, rim light, tint). The system Liquid Glass on iOS 26 draws itself,
  so there only `tint` and `tintAmount` apply.

  Nothing is saved: subscribe and write them to AsyncStorage / MMKV yourself if you want that.
*/

export type GlassSettings = {
  /** × how thick the glass is: how much its rim bends (Android 13+) */
  thickness: number;
  /** × how wide the curved rim is */
  edge: number;
  /** index of refraction (1 = no bend, glass ≈ 1.5) */
  bend: number;
  /** × the colour split at the rim */
  rainbow: number;
  /** × colour saturation behind the glass */
  vivid: number;
  /** × blur behind the glass */
  frost: number;
  /** × the rim light */
  shine: number;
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
  vivid: 1,
  frost: 1,
  shine: 1,
  shade: 0,
  tintAmount: 0,
  tint: "#ffffff",
  light: 1,
});

let state: GlassSettings = { ...GLASS_DEFAULTS };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** The current settings. */
export const getGlassSettings = (): GlassSettings => state;

/** Change some settings; every surface follows. */
export function setGlassSettings(patch: Partial<GlassSettings>) {
  state = { ...state, ...patch };
  emit();
}

/** Back to the defaults. */
export function resetGlassSettings() {
  state = { ...GLASS_DEFAULTS };
  emit();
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

/** The app-wide glass settings, re-rendering when they change. */
export function useGlassSettings(): GlassSettings {
  return useSyncExternalStore(subscribeGlassSettings, getGlassSettings, getGlassSettings);
}
