// Framework-free engine: the lens maths, the page-wide settings, touch light and adaptive tone.
export { lensMaps, specularMap, fieldMaps, capsuleSDF, smin } from "./lens";
export type { LensOptions, LensMaps, Field } from "./lens";

export {
  GLASS_DEFAULTS,
  getGlassSettings,
  setGlassSettings,
  resetGlassSettings,
  persistGlassSettings,
  subscribeGlassSettings,
  isGlassDefault,
} from "./settings";
export type { GlassSettings } from "./settings";

export { installGlassLight, uninstallGlassLight } from "./light";
export { watchTone, sampleUnder, lightness, TONE_DARK_BELOW, TONE_LIGHT_ABOVE } from "./tone";
export type { Tone } from "./tone";

export { supportsRefraction, CHANNELS, channelScales } from "./support";
