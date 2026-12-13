import { forwardRef, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  processColor,
  useColorScheme,
  type GestureResponderEvent,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import { callback } from 'react-native-nitro-modules'
import {
  GlassToneContext,
  supportsSystemGlass,
  useGlassProvider,
  type GlassComponent,
  type GlassTone,
  type ViewRef,
} from './context'
import { NativeGlassView, type GlassViewRef } from './NativeGlassView'
import { useGlassSettings } from './settings'

/*
  The one surface every component is made of. It takes every View prop, so it can stand in for
  a View anywhere. It is a plain React Native View holding its children, with one native glass
  view (Nitro) laid out behind them:

    iOS 26+      the system's own Liquid Glass (UIGlassEffect).
    older iOS    a system blur material, tint and a rim light from Core Animation layers.
    Android 13+  a lens: the <GlassBackdrop> drawn through an AGSL shader whose curved rim bends
                 light with Snell's law, with a light blur, a colour split and a specular rim.
    Android 12   a GPU blur (RenderEffect) of the <GlassBackdrop>, tint and rim light.

  Everything visual happens on the UI thread. JS sends props only when they change, and the
  press swell runs on the native animation driver. Touches go straight to the native view
  through synchronous JSI calls, so the touch light never waits on a React render.

  Variants follow Apple's Glass API:
    regular   blurs and adjusts luminosity to keep its label legible. Most things use it.
    clear     highly translucent, for glass over photos and video.
    prominent tinted (blue by default), for the one action people should find.
*/

export type GlassVariant = 'regular' | 'clear' | 'prominent'

export const SYSTEM_BLUE = '#0A84FF'

export type GlassOwnProps = {
  /** regular | clear | prominent. Default "regular". */
  variant?: GlassVariant
  /** A colour for the glass. Prominent glass uses it at full strength (default: the theme's accent). */
  tint?: string
  /** How strongly `tint` shows, 0 … 1. Default 0.28 (prominent 0.88). */
  tintAmount?: number
  /** Swell under the finger and settle with a bounce when pressed. Default: true when pressable. */
  interactive?: boolean
  /** Corner radius. Default: style.borderRadius, else a capsule. */
  radius?: number
  /** Strength of the rim light, 0 … 1.5. Default 0.9. */
  highlight?: number
  /** Blur strength 0 … 100. Default: 40 (clear: 14), × the app-wide frost setting. */
  intensity?: number
  /** What's behind the glass, so labels on it pick the right colour. "auto" follows the colour scheme. */
  tone?: GlassTone | 'auto'
  /** Glow under the finger when pressed. Default true. */
  touchLight?: boolean
  /** Use the system Liquid Glass when it's available (iOS 26+). Default true. */
  systemGlass?: boolean
  /** Width of the curved rim that bends the light, in points. Default: min(corner radius, 16). */
  bezel?: number
  /** Glass height at the rim, in points: more bends more. 0 = flat (frosted). Default: bezel × 1.2. */
  thickness?: number
  /** Index of refraction. Default: the app-wide `bend` setting (1.5). */
  ior?: number
  /** How much more blue bends than red at the rim, 0 … 0.3. Default 0.05. */
  dispersion?: number
  /**
   * Android: the nativeID of the view this glass draws through, instead of the provider's
   * <GlassBackdrop>. Glass drawn over other glass (a bubble over a tab bar) uses it to bend
   * what's on that glass.
   */
  backdropId?: string
  /** The native glass object, e.g. to call setShape() for liquid two-capsule shapes. */
  glassRef?: (glass: GlassViewRef | null) => void
  /**
   * Adaptive colour (Android): measure what's under the glass and switch its labels between
   * dark and light, dimming the glass a little under light labels. Overrides `tone` "auto".
   */
  adaptive?: boolean
  /** Called when the measured tone under the glass changes (Android). */
  onToneChange?: (tone: GlassTone) => void
  /** Makes the glass pressable (and interactive, unless `interactive={false}`). */
  onPress?: (e: GestureResponderEvent) => void
  onLongPress?: (e: GestureResponderEvent) => void
  onPressIn?: (e: GestureResponderEvent) => void
  onPressOut?: (e: GestureResponderEvent) => void
  disabled?: boolean
  children?: ReactNode
}

export type GlassProps = GlassOwnProps & Omit<ViewProps, keyof GlassOwnProps>

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export const Glass: GlassComponent<GlassProps> = forwardRef<ViewRef, GlassProps>(function Glass(
  {
    variant = 'regular',
    tint,
    tintAmount: tintAmountProp,
    interactive: interactiveProp,
    radius,
    highlight = 0.9,
    intensity,
    tone: toneProp = 'auto',
    touchLight = true,
    systemGlass = true,
    bezel,
    thickness,
    ior,
    dispersion = 0.05,
    backdropId,
    glassRef,
    adaptive = false,
    onToneChange,
    onPress,
    onLongPress,
    onPressIn,
    onPressOut,
    disabled = false,
    style,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel,
    children,
    ...rest
  },
  ref
) {
  const g = useGlassSettings()
  const provider = useGlassProvider()
  const dark = useColorScheme() === 'dark'
  const pressable = !!(onPress || onLongPress || onPressIn || onPressOut)
  const interactive = (interactiveProp ?? pressable) && !disabled
  const system = systemGlass && provider.preferSystemGlass && supportsSystemGlass()

  const flat = (StyleSheet.flatten(style) ?? {}) as ViewStyle
  const r = radius ?? (typeof flat.borderRadius === 'number' ? flat.borderRadius : -1)

  /* ---- adaptive colour: the native side measures what's under the glass (Android) ---- */
  const [measured, setMeasured] = useState<GlassTone | null>(null)
  const onToneLatest = useRef(onToneChange)
  onToneLatest.current = onToneChange
  const toneCallback = useMemo(
    () =>
      callback((isDark: boolean) => {
        const t: GlassTone = isDark ? 'dark' : 'light'
        setMeasured(t)
        onToneLatest.current?.(t)
      }),
    []
  )
  // once measuring, keep measuring: an optional native prop going back to undefined reaches
  // Nitro as null, which it rejects
  const measuredOnce = useRef(false)
  if ((adaptive || !!onToneChange) && Platform.OS === 'android') measuredOnce.current = true
  const measuring = measuredOnce.current
  const adaptiveTone = adaptive && Platform.OS === 'android' ? measured : null

  const tone: GlassTone =
    toneProp !== 'auto' ? toneProp : variant === 'prominent' ? 'dark' : (adaptiveTone ?? (dark ? 'dark' : 'light'))

  // one tint: the surface's own, else the app-wide one
  const tintColor = variant === 'prominent' ? (tint ?? provider.theme.accent) : (tint ?? (g.tintAmount > 0 ? g.tint : undefined))
  const tintAmount = tintAmountProp ?? (variant === 'prominent' ? 0.88 : tint ? 0.28 : g.tintAmount)
  const tintArgb = useMemo(() => {
    if (!tintColor) return undefined
    const c = processColor(tintColor)
    return typeof c === 'number' ? c : undefined
  }, [tintColor])

  const blur = Math.max(0, Math.min(100, (intensity ?? (variant === 'clear' ? 14 : variant === 'prominent' ? 30 : 40)) * g.frost))

  /* ---- native object, for touch light ---- */
  const native = useRef<GlassViewRef | null>(null)
  const glassRefLatest = useRef(glassRef)
  glassRefLatest.current = glassRef
  const hybridRef = useMemo(
    () =>
      callback((h: GlassViewRef) => {
        native.current = h
        glassRefLatest.current?.(h)
      }),
    []
  )

  /* ---- lens: the native side clamps the rim to the corner radius it lays out ---- */
  const bz = (bezel ?? (r >= 0 ? Math.min(r, 16) : 16)) * g.edge
  const thick = (thickness ?? bz * 1.2) * g.thickness
  const light = touchLight && !system && !disabled && g.light > 0

  /* ---- press swell (native driver) ---- */
  const scale = useRef(new Animated.Value(1)).current
  const animate = interactive && !system

  const touchStart = (e: GestureResponderEvent) => {
    onTouchStart?.(e)
    if (disabled) return
    if (light) native.current?.touchDown(e.nativeEvent.pageX, e.nativeEvent.pageY)
    if (animate) Animated.spring(scale, { toValue: 1.035, speed: 40, bounciness: 0, useNativeDriver: true }).start()
  }
  const touchMove = (e: GestureResponderEvent) => {
    onTouchMove?.(e)
    if (light) native.current?.touchMove(e.nativeEvent.pageX, e.nativeEvent.pageY)
  }
  const release = () => {
    if (light) native.current?.touchUp()
    if (animate) Animated.spring(scale, { toValue: 1, speed: 14, bounciness: 14, useNativeDriver: true }).start()
  }
  const touchEnd = (e: GestureResponderEvent) => {
    onTouchEnd?.(e)
    release()
  }
  const touchCancel = (e: GestureResponderEvent) => {
    onTouchCancel?.(e)
    release()
  }

  const outerStyle = [
    { borderRadius: r < 0 ? 9999 : r } as ViewStyle,
    style,
    animate ? ({ transform: [...((flat.transform as unknown[]) ?? []), { scale }] } as unknown as ViewStyle) : null,
    disabled ? { opacity: (flat.opacity ?? 1) * 0.45 } : null,
  ]

  const content = (
    <>
      <NativeGlassView
        pointerEvents={system && interactive ? 'auto' : 'none'}
        style={StyleSheet.absoluteFill}
        hybridRef={hybridRef}
        glassStyle={variant}
        scheme={dark ? 'dark' : 'light'}
        cornerRadius={r}
        // always a number: a tint that comes and goes (a bar tinted only over light pages) must
        // not send null to the native prop. No tint = transparent at strength 0.
        tintColor={tintArgb ?? 0}
        tintAmount={tintArgb == null ? 0 : tintAmount}
        blurAmount={blur}
        highlight={highlight * g.shine}
        // over something dark the glass dims a little so light labels stand out
        shade={Math.min(0.6, g.shade + (adaptiveTone === 'dark' ? 0.1 : 0))}
        touchLight={light ? g.light : 0}
        preferSystemGlass={systemGlass && provider.preferSystemGlass}
        interactive={interactive}
        backdropId={backdropId ?? provider.backdropId}
        thickness={thick}
        bezel={bz}
        ior={ior ?? g.bend}
        dispersion={dispersion * g.rainbow}
        vibrancy={g.vivid}
        onToneChange={measuring ? toneCallback : undefined}
      />
      <GlassToneContext.Provider value={tone}>{children}</GlassToneContext.Provider>
    </>
  )

  const common = {
    collapsable: false,
    ...rest,
    ref,
    onTouchStart: touchStart,
    onTouchMove: touchMove,
    onTouchEnd: touchEnd,
    onTouchCancel: touchCancel,
  }

  if (pressable) {
    return (
      <AnimatedPressable
        accessibilityRole="button"
        {...common}
        style={outerStyle as never}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        accessibilityState={{ disabled, ...rest.accessibilityState }}
      >
        {content}
      </AnimatedPressable>
    )
  }
  return (
    <Animated.View {...common} style={outerStyle}>
      {content}
    </Animated.View>
  )
})
