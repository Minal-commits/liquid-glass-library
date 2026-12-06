import type { HybridView, HybridViewMethods, HybridViewProps } from 'react-native-nitro-modules'

/** regular | clear | prominent, as in Apple's Glass API. */
export type GlassStyle = 'regular' | 'clear' | 'prominent'

/** Which way the system leans: picks the light or dark blur material. */
export type GlassScheme = 'light' | 'dark'

/*
  One native surface that draws the glass: on iOS 26+ the system UIGlassEffect, elsewhere a
  GPU blur of what's behind it, a tint, a rim light and a touch light. All of it is drawn on the
  UI thread; JS only sets props when something changes.

  It has no children. The JS <Glass> puts it behind its children, filling the same box.
*/
export interface GlassViewProps extends HybridViewProps {
  glassStyle: GlassStyle
  scheme: GlassScheme
  /** Corner radius in points. Negative = capsule (half the shorter side). */
  cornerRadius: number
  /** Tint as a processColor() value (ARGB). Omit for none. */
  tintColor?: number
  /** How strongly the tint shows, 0 … 1. */
  tintAmount: number
  /** Blur strength, 0 … 100. */
  blurAmount: number
  /** Rim light strength, 0 … 1.5. */
  highlight: number
  /** Darkens what's behind, 0 … 0.6. */
  shade: number
  /** Touch light strength, 0 = off. */
  touchLight: number
  /** Use the system Liquid Glass when available (iOS 26+). */
  preferSystemGlass: boolean
  /** iOS 26 system glass reacts to touches itself. */
  interactive: boolean
  /** Android: nativeID of the view to blur (a <GlassBackdrop>). */
  backdropId: string
  /**
   * The lens (Android 13+): the rim is a curved bezel that bends what's behind it with Snell's
   * law. Glass height at the rim in points (more bends more). 0 = no bend, frosted only.
   */
  thickness: number
  /** Width of the curved rim in points. */
  bezel: number
  /** Index of refraction, 1 … 2 (glass ≈ 1.5). */
  ior: number
  /** How much more blue bends than red at the rim, 0 … 0.3. */
  dispersion: number
  /** × colour saturation behind the glass. */
  vibrancy: number
  /**
   * Adaptive colour (Android): called when what's under the glass turns clearly dark (true) or
   * clearly light (false), from its average brightness with a gap between the two thresholds
   * so edges passing underneath don't make it flicker.
   */
  onToneChange?: (dark: boolean) => void
}

export interface GlassViewMethods extends HybridViewMethods {
  /** A finger went down at (x, y) in root-view coordinates (pageX / pageY). */
  touchDown(x: number, y: number): void
  /** The finger moved, root-view coordinates. */
  touchMove(x: number, y: number): void
  /** The finger lifted or the touch was cancelled. */
  touchUp(): void
  /**
   * Liquid shapes: draw two capsules blended with a smooth minimum instead of the view's own
   * rounded box, so they melt into one when close and pull apart with a neck of glass.
   * [ax, ay, aw, ah, bx, by, bw, bh, k] in points, relative to the view; k is how far apart
   * they can be and still join. An empty array goes back to the rounded box. Cheap: call it
   * every frame while animating.
   */
  setShape(shape: number[]): void
}

export type GlassView = HybridView<GlassViewProps, GlassViewMethods>
