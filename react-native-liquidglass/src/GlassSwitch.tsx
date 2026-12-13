import { useEffect, useMemo, useRef } from 'react'
import { Animated, PanResponder, Platform, StyleSheet, View, type ViewProps } from 'react-native'
import { Glass } from './Glass'
import { useGlassTheme } from './context'
import type { GlassLook, GlassSpring } from './GlassMenu'

/** A switch's dimensions, for sizes of your own. */
export type GlassSwitchMetrics = { width: number; height: number; knob: number }

export type GlassSwitchProps = Omit<ViewProps, 'children'> & {
  value: boolean
  onValueChange: (value: boolean) => void
  disabled?: boolean
  /** "ios" (51 × 31), "mac" (44 × 26), or your own metrics. Default "ios". */
  size?: 'ios' | 'mac' | GlassSwitchMetrics
  /** Track colour when on. Default: the theme's `switchOn` (system green). */
  onColor?: string
  /** Track colour when off. Default: the theme's `switchOff`. */
  offColor?: string
  /** The knob's colour at rest. Default white. */
  knobColor?: string
  /** How the knob grows while pressed, as x and y scale. Default { x: 1.5, y: 1.3 }. */
  pressScale?: { x: number; y: number }
  /** The pressed knob's glass. */
  knobGlass?: GlassLook
  /** How the knob slides. Default { speed: 18, bounciness: 6 }. */
  spring?: GlassSpring
}

const DIM = {
  ios: { width: 51, height: 31, knob: 27 },
  mac: { width: 44, height: 26, knob: 22 },
} as const

/**
 * A switch whose knob is a solid white pill at rest. Press it and the knob turns to clear glass,
 * wide enough to see the track through it. Drag it across, or tap.
 *
 * Every animation runs on the native driver: the track colour is a cross-fade, not an
 * interpolated colour, so nothing animates on the JS thread.
 */
export function GlassSwitch({
  value,
  onValueChange,
  disabled = false,
  size = 'ios',
  onColor,
  offColor,
  knobColor = '#fff',
  pressScale = { x: 1.5, y: 1.3 },
  knobGlass,
  spring,
  style,
  ...rest
}: GlassSwitchProps) {
  const theme = useGlassTheme()
  const m = typeof size === 'string' ? DIM[size] : size
  const d = { w: m.width, h: m.height, knob: m.knob, travel: m.width - m.height }
  const springRef = useRef(spring)
  springRef.current = spring
  const pad = (d.h - d.knob) / 2
  const x = useRef(new Animated.Value(value ? d.travel : 0)).current
  const active = useRef(new Animated.Value(0)).current

  // the latest props, for the gesture handlers (created once)
  const live = useRef({ value, onValueChange, disabled, travel: d.travel })
  live.current = { value, onValueChange, disabled, travel: d.travel }
  const gesture = useRef({ moved: false, dragging: false })

  const settle = (to: boolean) =>
    Animated.spring(x, { toValue: to ? live.current.travel : 0, speed: 18, bounciness: 6, ...springRef.current, useNativeDriver: true }).start()
  const press = (on: boolean) =>
    Animated.spring(active, { toValue: on ? 1 : 0, speed: on ? 30 : 16, bounciness: on ? 0 : 8, useNativeDriver: true }).start()

  useEffect(() => {
    if (!gesture.current.dragging) settle(value)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, d.travel])

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !live.current.disabled,
        onMoveShouldSetPanResponder: () => !live.current.disabled,
        // keep the drag when the finger wanders inside a scroll view
        onPanResponderTerminationRequest: () => !gesture.current.moved,
        onPanResponderGrant: () => {
          gesture.current = { moved: false, dragging: true }
          press(true)
        },
        onPanResponderMove: (_e, g) => {
          const { value: v, travel } = live.current
          if (!gesture.current.moved && Math.abs(g.dx) > 3) gesture.current.moved = true
          if (gesture.current.moved) x.setValue(Math.max(0, Math.min(travel, (v ? travel : 0) + g.dx)))
        },
        onPanResponderRelease: (_e, g) => {
          const { value: v, travel, onValueChange: change } = live.current
          const next = gesture.current.moved ? Math.max(0, Math.min(travel, (v ? travel : 0) + g.dx)) > travel / 2 : !v
          gesture.current.dragging = false
          press(false)
          settle(next)
          if (next !== v) {
            change(next)
            // a controlled switch whose parent kept the old value springs back
            requestAnimationFrame(() => {
              if (live.current.value === v) settle(v)
            })
          }
        },
        onPanResponderTerminate: () => {
          gesture.current.dragging = false
          press(false)
          settle(live.current.value)
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const on = x.interpolate({ inputRange: [0, d.travel], outputRange: [0, 1], extrapolate: 'clamp' })
  const solid = active.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
  const sx = active.interpolate({ inputRange: [0, 1], outputRange: [1, pressScale.x] })
  const sy = active.interpolate({ inputRange: [0, 1], outputRange: [1, pressScale.y] })
  const round = { borderRadius: d.h / 2 }
  const knobRound = { borderRadius: d.knob / 2 }

  return (
    <View
      accessible
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'activate' && !disabled) onValueChange(!value)
      }}
      {...rest}
      {...pan.panHandlers}
      style={[{ width: d.w, height: d.h, opacity: disabled ? 0.45 : 1 }, style]}
    >
      <View style={[StyleSheet.absoluteFill, round, { backgroundColor: offColor ?? theme.switchOff }]} />
      <Animated.View style={[StyleSheet.absoluteFill, round, { backgroundColor: onColor ?? theme.switchOn, opacity: on }]} />
      <Animated.View
        pointerEvents="none"
        style={[
          s.knob,
          knobRound,
          {
            top: pad,
            left: pad,
            width: d.knob,
            height: d.knob,
            transform: [{ translateX: x }, { scaleX: sx }, { scaleY: sy }],
          },
        ]}
      >
        <Glass variant="clear" touchLight={false} tone="light" intensity={6} {...knobGlass} radius={d.knob / 2} style={StyleSheet.absoluteFill} />
        <Animated.View style={[StyleSheet.absoluteFill, knobRound, { backgroundColor: knobColor, opacity: solid }]} />
      </Animated.View>
    </View>
  )
}

const s = StyleSheet.create({
  knob: {
    position: 'absolute',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
      default: {},
    }),
  },
})
