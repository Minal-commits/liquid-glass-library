/*
  Only Chromium can run an SVG filter as a backdrop-filter. Everywhere else the glass still
  blurs, tints and lights up, it just doesn't bend what's behind it.
*/
export function supportsRefraction(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /Chrome|Chromium|Edg\//.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

/** The colour-matrix rows that keep one channel (r, g or b) of a displaced copy. */
export const CHANNELS = [
  "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
  "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
  "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
] as const;

/** How much more each channel bends than red, for a dispersion amount (0 … 0.2). */
export const channelScales = (dispersion: number) => [1, 1 + dispersion / 2, 1 + dispersion] as const;
