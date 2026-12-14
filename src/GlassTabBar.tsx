import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentRef,
  type ReactNode,
} from 'react'
import {
  Animated,
  BackHandler,
  Keyboard,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { Glass } from './Glass'
import { GlassText } from './GlassText'
import { GlassToneContext, useGlassLabelColor, useGlassTheme, type GlassTone } from './context'
import type { GlassLook } from './GlassMenu'
import type { GlassViewRef } from './NativeGlassView'

/*
  The liquid glass tab bar.

  It starts as one capsule: the tabs and an accessory (search, by default). Scroll down and the
  accessory pulls away like a drop leaving a puddle: for a moment the two are joined by a neck of
  glass that stretches, thins and snaps, and the drop wobbles round. Scroll back up and they melt
  into one again. That only works if it's really one piece of glass, so the bar is one native
  glass view whose shape is two capsules blended with a smooth minimum (setShape).

  The selected tab sits under a small glass bubble. Press and hold and it lifts into a lens you
  can drag across the tabs; let go and it springs to the nearest one. Tap search and the bar
  shrinks to a circle while search stretches into a field, lifted above the keyboard.

  60 fps: one spring simulation runs on requestAnimationFrame, only while something moves. Each
  frame it makes two synchronous JSI calls (the two glass shapes) and writes Animated values that
  drive only transforms and opacity on the native side: no layout, no React render.
*/

/* ------------------------------------------------------------------ types */

/** What a tab icon is drawn with. Same signature as React Navigation's `tabBarIcon`. */
export type GlassTabIconProps = { focused: boolean; color: string; size: number }

export type GlassTabItem = {
  key: string
  label: string
  icon?: (props: GlassTabIconProps) => ReactNode
  accessibilityLabel?: string
}

/** A stiffness / damping pair for the bar's springs. */
export type GlassTabSpring = { stiffness: number; damping: number }

export type GlassTabSearch = {
  /** The label under the icon while it sits in the bar. Default "Search". */
  label?: string
  placeholder?: string
  /** The icon. Default: a magnifier drawn with views. */
  icon?: (props: GlassTabIconProps) => ReactNode
  onOpen?: () => void
  onClose?: () => void
  onChangeText?: (text: string) => void
  onSubmit?: (text: string) => void
  /** Close the field after submitting. Default true. */
  closeOnSubmit?: boolean
  /** More props for the TextInput. */
  inputProps?: TextInputProps
  /** Draw the field yourself. */
  renderField?: (p: { close: () => void; color: string; placeholderColor: string }) => ReactNode
}

export type GlassTabAccessory = {
  /** The icon. */
  icon: (props: GlassTabIconProps) => ReactNode
  /** The label under it while it sits in the bar. */
  label?: string
  accessibilityLabel?: string
  onPress: () => void
}

export type GlassTabBarProps = {
  items: GlassTabItem[]
  index: number
  onSelect: (index: number) => void
  /** Pressed and held: the bubble lifted on this tab. */
  onLongPress?: (index: number) => void

  /**
   * The drop that pulls away: search (default, opens a field), a button of your own, or false
   * for a bar of tabs only.
   */
  search?: GlassTabSearch | false
  /** A button instead of search. Takes the drop's place. */
  accessory?: GlassTabAccessory
  /**
   * When the drop pulls away. "scroll" (default) follows useGlassTabBarScroll() /
   * setGlassTabBarCollapsed(); "always" and "never" pin it. `collapsed` overrides all three.
   */
  detach?: 'scroll' | 'always' | 'never'
  collapsed?: boolean

  /* layout */
  /**
   * Bar height. Default 62, the height of iOS 26's floating tab bar. It stays fixed: labels don't
   * grow with the system font size, so the bar never changes height.
   */
  height?: number
  /** Space between the tabs and the drop once apart. Default 12. */
  gap?: number
  /** Margin to the screen's sides. Default 16. */
  inset?: number
  /** Bottom safe-area inset. */
  bottom?: number
  /** Space above the safe area. Default 10. */
  bottomOffset?: number
  /** Show labels under the icons. Default true. */
  labels?: boolean
  iconSize?: number
  labelStyle?: StyleProp<TextStyle>
  style?: StyleProp<ViewStyle>

  /* colour */
  /** The selected tab. Default: the theme's accent. */
  activeColor?: string
  /** The other tabs. Default: picked from the glass (white on dark, dark on light). */
  inactiveColor?: string
  /** Labels follow what's under the bar (Android). Default true. */
  adaptive?: boolean
  /** Anything else about the bar's glass (tint, intensity, bezel …). */
  glass?: GlassLook
  /**
   * Over a plain light page clear glass has nothing to bend and disappears, so the bar takes a
   * light grey tint while the page under it is light. Set your own colour and amount, or false.
   * Default { tint: "#8E8E93", amount: 0.16 }. Ignored when `glass.tint` is set.
   */
  contrast?: false | { tint: string; amount: number }
  /** nativeID of the page the bar bends (its <GlassBackdrop>). Default: the provider's. */
  backdropId?: string

  /* the bubble over the selected tab */
  bubble?:
    | false
    | {
        /** Its tint over light and over dark pages. */
        tint?: { light: string; dark: string }
        tintAmount?: number
        /** Its glass at rest, and lifted under the finger. */
        rest?: GlassLook
        lifted?: GlassLook
        /** How long to hold before it lifts, ms. Default 220. */
        holdDelay?: number
        /** Stretch the way it's moving. Default true. */
        stretch?: boolean
        /** Inset from the bar's edge. Default 4. */
        inset?: number
      }

  /* motion */
  liquid?: {
    /** How far apart the two stay joined at rest, in points. Default 7. */
    join?: number
    /** How much faster parting stretches the neck further. Default 0.07. */
    viscosity?: number
    /** The longest neck. Default 70. */
    maxJoin?: number
    /** How much the drop wobbles after it snaps off, 0 = none. Default 0.1. */
    wobble?: number
  }
  springs?: Partial<Record<'split' | 'search' | 'bubble' | 'drag' | 'lift', GlassTabSpring>>

  /** Keep the search field above the keyboard. Default true. */
  keyboardAvoiding?: boolean
  /** Space between the bar and the keyboard. Default 10. */
  keyboardSpacing?: number
}

/* ------------------------------------------- scroll: when the drop pulls away */

let collapsedNow = false
const collapseListeners = new Set<() => void>()

/** Pull the drop away (true) or melt it back in (false). */
export function setGlassTabBarCollapsed(v: boolean) {
  if (v === collapsedNow) return
  collapsedNow = v
  collapseListeners.forEach((l) => l())
}
const subscribeCollapse = (l: () => void) => {
  collapseListeners.add(l)
  return () => {
    collapseListeners.delete(l)
  }
}
/** Whether the drop is pulled away. */
export const useGlassTabBarCollapsed = () => useSyncExternalStore(subscribeCollapse, () => collapsedNow, () => collapsedNow)

/**
 * An onScroll handler for a screen's ScrollView / FlatList: scrolling down pulls the drop away,
 * scrolling back up (or reaching the top) melts it back in. Use scrollEventThrottle={16}.
 */
export function useGlassTabBarScroll(options: { threshold?: number; top?: number } = {}) {
  const { threshold = 3, top = 40 } = options
  const last = useRef(0)
  return useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y
      const dy = y - last.current
      last.current = y
      if (y < top) setGlassTabBarCollapsed(false)
      else if (dy > threshold) setGlassTabBarCollapsed(true)
      else if (dy < -threshold * 2) setGlassTabBarCollapsed(false)
    },
    [threshold, top]
  )
}

/* ----------------------------------------------------------------- engine */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** An Animated.Value that lives on the native side: setValue() skips JS layout and rendering. */
function nativeValue(v = 0) {
  const a = new Animated.Value(v)
  Animated.timing(a, { toValue: v, duration: 0, useNativeDriver: true }).start()
  return a
}

/** How much the bar swells while the lens is lifted. */
const SWELL = 0.035
/**
 * Lifted, the lens pops out past the bar on every side by this share of the bar's height, as
 * iOS 26's selection bubble does. It bends the page there, so the overflow shows real content.
 */
const LENS_GROW = 0.07
/** Room around the bar for the lens's view, so the grown lens isn't cut off. */
const LENS_MARGIN = 16

const DEFAULT_CONTRAST = { tint: '#8E8E93', amount: 0.16 }

const TAB_ACTIONS = [{ name: 'activate' }, { name: 'longpress' }] as const

const SPRINGS: Record<'split' | 'search' | 'bubble' | 'drag' | 'lift', GlassTabSpring> = {
  split: { stiffness: 240, damping: 22 },
  search: { stiffness: 220, damping: 24 },
  bubble: { stiffness: 320, damping: 20 },
  drag: { stiffness: 1100, damping: 60 },
  lift: { stiffness: 520, damping: 30 },
}

type Sim = {
  p: number // 0 one capsule … 1 drop pulled away
  pv: number
  q: number // 0 tabs … 1 search field
  qv: number
  bx: number // bubble centre
  bxv: number
  lift: number
  liftv: number
  gapPrev: number
  kPrev: number
  wob: number // seconds since the drop snapped off, -1 = still
  raf: number
  last: number
  dragX: number | null
}

/** One step of a damped spring (semi-implicit Euler, in substeps for stiff springs). */
function spring(s: Sim, x: 'p' | 'q' | 'bx' | 'lift', v: 'pv' | 'qv' | 'bxv' | 'liftv', to: number, dt: number, sp: GlassTabSpring) {
  const n = 3
  const h = dt / n
  for (let i = 0; i < n; i++) {
    s[v] += (-sp.stiffness * (s[x] - to) - sp.damping * s[v]) * h
    s[x] += s[v] * h
  }
}

let barCount = 0

/** A magnifier drawn with views, so the package needs no SVG library. */
function Magnifier({ color, size }: GlassTabIconProps) {
  const r = size * 0.36
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          left: size * 0.12,
          top: size * 0.12,
          width: r * 2,
          height: r * 2,
          borderRadius: r,
          borderWidth: size / 12,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size * 0.62,
          top: size * 0.72,
          width: size * 0.3,
          height: size / 12,
          borderRadius: size / 24,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  )
}

/* -------------------------------------------------------------- component */

/**
 * The liquid glass tab bar. Navigator-agnostic: give it items, the index and onSelect. For React
 * Navigation or Expo Router use <GlassNavigationTabBar> as the navigator's `tabBar`.
 */
export function GlassTabBar(props: GlassTabBarProps) {
  const {
    items,
    index,
    onSelect,
    onLongPress,
    search: searchOpt = {},
    accessory,
    detach = 'scroll',
    collapsed: collapsedProp,
    height: H = 62,
    gap: GAP = 12,
    inset = 16,
    bottom = 0,
    bottomOffset = 10,
    labels = true,
    iconSize = 24,
    labelStyle,
    style,
    activeColor,
    inactiveColor,
    adaptive = true,
    glass,
    contrast = DEFAULT_CONTRAST,
    backdropId,
    bubble: bubbleOpt = {},
    liquid = {},
    springs: springsOpt,
    keyboardAvoiding = true,
    keyboardSpacing = 10,
  } = props

  const theme = useGlassTheme()
  const active = activeColor ?? theme.accent
  const { width } = useWindowDimensions()
  const W = width - inset * 2
  const N = Math.max(1, items.length)
  const search = accessory ? false : searchOpt
  const hasDrop = !!accessory || search !== false
  const D = hasDrop ? 1 : 0

  const scrolled = useGlassTabBarCollapsed()
  const collapsed = collapsedProp ?? (detach === 'always' ? true : detach === 'never' ? false : scrolled)

  const [barId] = useState(() => `liquid-tabbar-${++barCount}`)
  const [mode, setMode] = useState<'tabs' | 'search'>('tabs')
  const [lifted, setLifted] = useState(false)
  const [tone, setTone] = useState<GlassTone>('light')
  const [, setSettledAt] = useState(0)
  const settled = useRef(() => setSettledAt((n) => n + 1))
  const bar =useRef<GlassViewRef | null>(null)
  const bubble = useRef<GlassViewRef | null>(null)

  const av = useRef({ p: nativeValue(0), q: nativeValue(0), lift: nativeValue(0) }).current
  const sim = useRef<Sim>({
    p: 0, pv: 0, q: 0, qv: 0, bx: NaN, bxv: 0, lift: 0, liftv: 0,
    gapPrev: 0, kPrev: 0, wob: -1, raf: 0, last: 0, dragX: null,
  }).current

  // slot widths: merged = the tabs and the drop share the bar; apart = the tabs share what's left
  const merged = W / (N + D)
  const apart = hasDrop ? (W - H - GAP) / N : W / N

  const bub = bubbleOpt === false ? null : bubbleOpt
  const springs = useMemo(() => ({ ...SPRINGS, ...springsOpt }), [springsOpt])

  // everything the animation loop reads, current every render
  const goal = useRef({ p: 0, q: 0, index, lifted: false, W, N, H, GAP, D, springs, liquid, bub })
  goal.current = {
    p: hasDrop && collapsed && mode === 'tabs' ? 1 : 0,
    q: mode === 'search' ? 1 : 0,
    index,
    lifted,
    W,
    N,
    H,
    GAP,
    D,
    springs,
    liquid,
    bub,
  }

  const step = useCallback(
    (now: number) => {
      // a frame that throws must not leave a stale id behind: kick() would never restart the loop
      // and the bar would stop following its state (search opening, tabs changing …)
      sim.raf = 0
      const g = goal.current
      const { W: w, H: h, GAP: gp, D: d, springs: sp } = g
      const sw = d ? lerp(w / (g.N + 1), (w - h - gp) / g.N, sim.p) : w / g.N
      const dt = clamp((now - sim.last) / 1000, 0.001, 0.034)
      sim.last = now

      spring(sim, 'p', 'pv', g.p, dt, sp.split)
      spring(sim, 'q', 'qv', g.q, dt, sp.search)
      const bubbleTo = sim.dragX ?? (g.index + 0.5) * sw
      if (Number.isNaN(sim.bx)) sim.bx = bubbleTo
      spring(sim, 'bx', 'bxv', bubbleTo, dt, sim.dragX != null ? sp.drag : sp.bubble)
      spring(sim, 'lift', 'liftv', g.lifted ? 1 : 0, dt, sp.lift)

      if (d) {
        // the two capsules: tabs [0, a1] and the drop [b0, w]
        const a1 = lerp(lerp(w, w - h - gp, sim.p), h, sim.q)
        const b0 = lerp(w - h, h + gp, sim.q)
        const gap = b0 - a1
        const gapV = (gap - sim.gapPrev) / dt
        // viscosity: the faster they part, the further apart they stay joined
        const k = (g.liquid.join ?? 7) + Math.min(g.liquid.maxJoin ?? 70, Math.abs(gapV) * (g.liquid.viscosity ?? 0.07))
        if (sim.gapPrev < sim.kPrev && gap >= k && gapV > 0) sim.wob = 0 // the neck snapped
        sim.gapPrev = gap
        sim.kPrev = k
        // while the drop sits inside the bar, no blending: a smooth union would bulge it out
        const kDraw = k * clamp((gap + 10) / 10, 0, 1)

        // the drop wobbles round after it snaps off
        let wob = 0
        if (sim.wob >= 0) {
          sim.wob += dt
          wob = (g.liquid.wobble ?? 0.1) * Math.exp(-sim.wob * 6) * Math.sin(sim.wob * Math.PI * 2 * 3.4)
          if (sim.wob > 1) sim.wob = -1
        }
        const bwBase = w - b0
        const bw = bwBase + h * wob
        const bh = h * (1 - wob)
        const bcx = b0 + bwBase / 2
        bar.current?.setShape([0, 0, a1, h, bcx - bw / 2, (h - bh) / 2, bw, bh, kDraw])
      } else {
        bar.current?.setShape([0, 0, w, h, 0, 0, 0, 0, 0])
      }

      // the bubble: lifts, and stretches the way it's moving, but always inside the tabs' glass:
      // a lens wider or taller than the bar would hang off its edges
      if (g.bub) {
        // a little past 1 while the lift spring overshoots: the bubble pops, then settles
        const lift = clamp(sim.lift, 0, 1.15)
        const pad = g.bub.inset ?? 4
        const grow = h * LENS_GROW
        const tabsEnd = g.N * sw // the tabs' capsule; the drop (merged or apart) is beyond it
        const stretch = g.bub.stretch === false ? 0 : Math.min(18, Math.abs(sim.bxv) * 0.024)
        // at rest: inset in the bar. Lifted: out past it by `grow` on every side (a bit more
        // sideways, so the slot's icon has room)
        const ubw = lerp(sw - pad * 2 + 2, sw + grow * 2.4, lift) + stretch
        const ubh = lerp(h - pad * 2, h + grow * 2, lift) - stretch * 0.2
        // how far it may reach past the tabs' ends: inset at rest, as far as it grows when lifted
        const reach = lerp(-pad, grow, lift)
        const left = clamp(sim.bx - ubw / 2, -reach, tabsEnd + reach - ubw)
        const m = LENS_MARGIN
        bubble.current?.setShape([left + m, (h - ubh) / 2 + m, ubw, ubh, 0, 0, 0, 0, 0])
      }

      av.p.setValue(sim.p)
      av.q.setValue(sim.q)
      av.lift.setValue(clamp(sim.lift, -0.2, 1.2))

      const busy =
        Math.abs(sim.p - g.p) > 1e-3 || Math.abs(sim.pv) > 1e-3 ||
        Math.abs(sim.q - g.q) > 1e-3 || Math.abs(sim.qv) > 1e-3 ||
        Math.abs(sim.bx - bubbleTo) > 0.2 || Math.abs(sim.bxv) > 0.5 ||
        Math.abs(sim.lift - (g.lifted ? 1 : 0)) > 1e-3 || Math.abs(sim.liftv) > 1e-3 ||
        sim.wob >= 0 || sim.dragX != null
      sim.raf = busy ? requestAnimationFrame(step) : 0
      if (!busy) {
        // the frames above moved the views natively (setValue), so React's shadow tree still
        // holds the transforms of the last render, which came at the start of the move (the
        // tap that changed mode). Pressable measures its hit region from that tree: the search
        // button would think it's still where it sat during search, and cancel the next tap on
        // it. One render once still commits where everything really is.
        sim.p = g.p
        sim.q = g.q
        av.p.setValue(sim.p)
        av.q.setValue(sim.q)
        settled.current()
      }
    },
    [av, sim]
  )

  const kick = useCallback(() => {
    if (sim.raf) return // already running: the next frame reads the new goal
    sim.last = performance.now()
    sim.raf = requestAnimationFrame(step)
  }, [sim, step])

  useEffect(kick, [collapsed, mode, index, lifted, W, N, H, GAP, D, kick])
  useEffect(() => () => cancelAnimationFrame(sim.raf), [sim])

  const onBar = useCallback(
    (g: GlassViewRef | null) => {
      bar.current = g
      kick()
    },
    [kick]
  )
  const onBubble = useCallback(
    (g: GlassViewRef | null) => {
      bubble.current = g
      kick()
    },
    [kick]
  )

  /* ---- press, hold and slide on the tabs ---- */
  const live = useRef({ onSelect, onLongPress, N, holdDelay: bub?.holdDelay ?? 220, hasBubble: !!bub })
  live.current = { onSelect, onLongPress, N, holdDelay: bub?.holdDelay ?? 220, hasBubble: !!bub }
  const touch = useRef({ timer: undefined as ReturnType<typeof setTimeout> | undefined, x0: 0, lifted: false })

  // where the tabs start on screen: the bar isn't always at x = inset (side safe areas, split
  // screen, a custom style), so it's measured on layout and again at every touch
  const tabsArea = useRef<ComponentRef<typeof View>>(null)
  const origin = useRef(inset)
  const measureOrigin = useCallback(() => {
    tabsArea.current?.measure((_x, _y, _w, _h, pageX) => {
      if (Number.isFinite(pageX)) origin.current = pageX
    })
  }, [])

  const pan = useMemo(() => {
    // the bar swells about its centre while the lens is lifted: undo that, so the lens stays
    // under the finger
    const barX = (pageX: number) => {
      const g = goal.current
      const sc = 1 + SWELL * clamp(sim.lift, 0, 1)
      return (pageX - origin.current - g.W / 2) / sc + g.W / 2
    }
    const slotAt = (x: number) => {
      const g = goal.current
      const sw = g.D ? lerp(g.W / (g.N + 1), (g.W - g.H - g.GAP) / g.N, sim.p) : g.W / g.N
      return clamp(Math.floor(x / sw), 0, g.N - 1)
    }
    const lift = (x: number, held: boolean) => {
      if (!live.current.hasBubble) return
      touch.current.lifted = true
      sim.dragX = x
      setLifted(true)
      kick()
      if (held) live.current.onLongPress?.(slotAt(x))
    }
    const drop = () => {
      clearTimeout(touch.current.timer)
      sim.dragX = null
      touch.current.lifted = false
      setLifted(false)
      kick()
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !touch.current.lifted,
      onPanResponderGrant: (e) => {
        measureOrigin()
        const x = barX(e.nativeEvent.pageX)
        touch.current.x0 = x
        touch.current.lifted = false
        touch.current.timer = setTimeout(() => lift(x, true), live.current.holdDelay) // press and hold
      },
      onPanResponderMove: (e) => {
        const x = barX(e.nativeEvent.pageX)
        if (!touch.current.lifted && Math.abs(x - touch.current.x0) > 8) {
          clearTimeout(touch.current.timer)
          lift(x, false)
        }
        if (touch.current.lifted) {
          sim.dragX = x
          kick()
        }
      },
      onPanResponderRelease: (e) => {
        const x = sim.dragX ?? barX(e.nativeEvent.pageX)
        drop()
        live.current.onSelect(slotAt(x)) // whatever you let go on is what you get
      },
      onPanResponderTerminate: drop,
    })
  }, [kick, measureOrigin, sim])

  /* ---- search ---- */
  const searchRef = useRef(search)
  searchRef.current = search
  const openSearch = () => {
    if (accessory) return accessory.onPress()
    setMode('search')
    if (searchRef.current) searchRef.current.onOpen?.()
  }
  const closeSearch = useCallback(() => {
    Keyboard.dismiss()
    setMode('tabs')
    if (searchRef.current) searchRef.current.onClose?.()
  }, [])

  // Android back closes the search instead of leaving the screen
  useEffect(() => {
    if (mode !== 'search') return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeSearch()
      return true
    })
    return () => sub.remove()
  }, [mode, closeSearch])

  /* ---- keep the search field above the keyboard ---- */
  const wrap = useRef<ComponentRef<typeof View>>(null)
  const raise = useRef(nativeValue(0)).current
  const raised = useRef(0)
  const searching = mode === 'search'
  useEffect(() => {
    const to = (v: number, duration: number) => {
      raised.current = v
      Animated.timing(raise, { toValue: v, duration, useNativeDriver: true }).start()
    }
    if (!searching || !keyboardAvoiding) {
      if (raised.current !== 0) to(0, 220)
      return
    }
    const ios = Platform.OS === 'ios'
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      // how far the keyboard's top edge is above the bar's bottom (+ a little air)
      // the anchor never moves (the raise is on the view inside it), so every event gives the
      // same answer. Measuring the raised view instead counted the raise twice when Android sent
      // a second event while the first raise was still animating (a cold keyboard sends two).
      wrap.current?.measureInWindow((_x, y, _w, h) => {
        const overlap = y + h + keyboardSpacing - e.endCoordinates.screenY
        to(-Math.max(0, overlap), ios ? e.duration || 250 : 200)
      })
    })
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => to(0, 200))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [searching, keyboardAvoiding, keyboardSpacing, raise])

  /* ---- the contents: transforms and opacity only, from p (pulled apart) and q (search) ---- */
  const tabsOpacity = useMemo(() => av.q.interpolate({ inputRange: [0, 0.45], outputRange: [1, 0], extrapolate: 'clamp' }), [av])
  const tabX = useMemo(
    () => items.map((_, i) => av.p.interpolate({ inputRange: [0, 1], outputRange: [i * merged, (i + 0.5) * apart - merged / 2] })),
    [av, items, merged, apart]
  )
  const dropAnim = useMemo(() => {
    // the drop's button: last slot → the drop → the start of the field
    const half = H / 2
    const base = av.p.interpolate({ inputRange: [0, 1], outputRange: [W - merged / 2 - half, W - H / 2 - half] })
    const x = Animated.add(Animated.multiply(base, Animated.add(1, Animated.multiply(av.q, -1))), Animated.multiply(av.q, H + GAP + 28 - half))
    const label = Animated.multiply(
      av.p.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }),
      av.q.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' })
    )
    // with its label gone the icon slides down to the middle of the drop
    const shift = labels ? Animated.multiply(Animated.add(1, Animated.multiply(label, -1)), LABEL_SHIFT) : 0
    const field = av.q.interpolate({ inputRange: [0.55, 1], outputRange: [0, 1], extrapolate: 'clamp' })
    const circle = av.q.interpolate({ inputRange: [0.5, 1], outputRange: [0, 1], extrapolate: 'clamp' })
    return { x, label, shift, field, circle }
  }, [av, W, H, GAP, merged, labels])
  // pressed and held, the whole bar swells a little, as on iOS
  const swell = useMemo(() => av.lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + SWELL] }), [av])
  // the tabs drawn over the lifted lens: there only while it's lifted, and never during search
  const overTabsOpacity = useMemo(
    () =>
      Animated.multiply(
        av.lift.interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' }),
        av.q.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' })
      ),
    [av]
  )
  const bubbleOpacity = useMemo(() => av.q.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }), [av])

  const current = items[index]
  const dropIcon = accessory?.icon ?? (search ? search.icon : undefined) ?? Magnifier
  const dropLabel = accessory ? accessory.label : search ? (search.label ?? 'Search') : undefined
  const restLook: GlassLook = {
    bezel: 10,
    thickness: 8,
    dispersion: 0.05,
    highlight: 0.7,
    ...bub?.rest,
  }
  const liftLook: GlassLook = { bezel: 22, thickness: 34, dispersion: 0.12, highlight: 1.2, ...bub?.lifted }
  const bubbleTint = bub?.tint ?? { light: '#8E8E93', dark: '#ffffff' }

  return (
    <View
      ref={wrap}
      collapsable={false}
      pointerEvents="box-none"
      style={[s.wrap, { height: H, bottom: bottom + bottomOffset, left: inset, width: W }, style]}
    >
    <Animated.View pointerEvents="box-none" style={{ width: W, height: H, transform: [{ translateY: raise }, { scale: swell }] }}>
      <Glass
        intensity={46}
        {...(contrast && tone === 'light' && glass?.tint == null ? { tint: contrast.tint, tintAmount: contrast.amount } : null)}
        {...glass}
        nativeID={barId}
        backdropId={backdropId ?? glass?.backdropId}
        glassRef={onBar}
        adaptive={adaptive}
        onToneChange={setTone}
        radius={H / 2}
        style={{ width: W, height: H }}
      >
        <View
          ref={tabsArea}
          collapsable={false}
          onLayout={measureOrigin}
          accessibilityRole="tablist"
          style={{ position: 'absolute', left: 0, top: 0, height: H, width: hasDrop ? W - H - GAP : W }}
          pointerEvents={mode === 'tabs' ? 'auto' : 'none'}
          {...pan.panHandlers}
        >
          {items.map((t, i) => (
            <Animated.View
              key={t.key}
              style={[s.item, { height: H, width: merged, opacity: tabsOpacity, transform: [{ translateX: tabX[i] }] }]}
              accessible
              accessibilityRole="tab"
              accessibilityState={{ selected: i === index }}
              accessibilityLabel={t.accessibilityLabel ?? t.label}
              // touches go through the pan responder; screen readers activate tabs with actions
              accessibilityActions={TAB_ACTIONS}
              onAccessibilityAction={(e) => {
                if (e.nativeEvent.actionName === 'activate') onSelect(i)
                else if (e.nativeEvent.actionName === 'longpress') onLongPress?.(i)
              }}
            >
              <TabContent
                item={t}
                selected={i === index}
                active={active}
                inactive={inactiveColor}
                iconSize={iconSize}
                labels={labels}
                labelStyle={labelStyle}
              />
            </Animated.View>
          ))}
        </View>

        {hasDrop && (
          <Animated.View
            style={{ position: 'absolute', left: 0, top: 0, width: H, height: H, transform: [{ translateX: dropAnim.x }] }}
            pointerEvents={mode === 'tabs' ? 'auto' : 'none'}
          >
            <Pressable
              onPress={openSearch}
              accessibilityRole={accessory ? 'button' : 'search'}
              accessibilityLabel={accessory?.accessibilityLabel ?? dropLabel ?? 'Search'}
              style={s.fill}
            >
              <DropGlyph
                icon={dropIcon}
                label={dropLabel}
                labels={labels}
                labelOpacity={dropAnim.label}
                shift={dropAnim.shift}
                color={inactiveColor}
                iconSize={iconSize}
                labelStyle={labelStyle}
              />
            </Pressable>
          </Animated.View>
        )}

        {search !== false && (
          <>
            <Animated.View
              pointerEvents={mode === 'search' ? 'auto' : 'none'}
              style={[s.field, { height: H, left: H + GAP + 50, width: W - (H + GAP + 50) - 18, opacity: dropAnim.field }]}
            >
              {mode === 'search' && <SearchField options={search} onClose={closeSearch} />}
            </Animated.View>

            {/* the bar shrunk to a circle, showing where you were */}
            <Animated.View
              pointerEvents={mode === 'search' ? 'auto' : 'none'}
              style={{ position: 'absolute', left: 0, top: 0, width: H, height: H, opacity: dropAnim.circle }}
            >
              <Pressable onPress={closeSearch} accessibilityRole="button" accessibilityLabel={`Back to ${current?.label ?? 'tabs'}`} style={s.center}>
                {current?.icon?.({ focused: true, color: active, size: iconSize })}
              </Pressable>
            </Animated.View>
          </>
        )}
      </Glass>

      {/* the bubble: a lens over the bar. At rest it bends the bar; lifted, it grows past the
          bar and bends the page, with the tabs drawn again on top so they stay crisp */}
      {bub && (
        <Glass
          pointerEvents="none"
          tone={tone}
          tint={tone === 'dark' ? bubbleTint.dark : bubbleTint.light}
          tintAmount={bub.tintAmount ?? (lifted ? 0.04 : tone === 'dark' ? 0.14 : 0.2)}
          intensity={0}
          touchLight={false}
          {...(lifted ? liftLook : restLook)}
          backdropId={lifted ? (backdropId ?? glass?.backdropId) : barId}
          glassRef={onBubble}
          radius={H / 2}
          style={[
            s.lens,
            { left: -LENS_MARGIN, top: -LENS_MARGIN, width: W + LENS_MARGIN * 2, height: H + LENS_MARGIN * 2, opacity: bubbleOpacity as never },
          ]}
        />
      )}
      {bub && (
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[s.lens, { left: 0, top: 0, width: W, height: H, opacity: overTabsOpacity }]}
        >
          <GlassToneContext.Provider value={tone}>
            {items.map((t, i) => (
              <Animated.View key={t.key} style={[s.item, { height: H, width: merged, transform: [{ translateX: tabX[i] }] }]}>
                <TabContent
                  item={t}
                  selected={i === index}
                  active={active}
                  inactive={inactiveColor}
                  iconSize={iconSize}
                  labels={labels}
                  labelStyle={labelStyle}
                />
              </Animated.View>
            ))}
          </GlassToneContext.Provider>
        </Animated.View>
      )}
    </Animated.View>
    </View>
  )
}

/* ---- pieces drawn on the glass (they pick their colour from the glass's tone) ---- */

const LABEL_LINE = 12
const LABEL_GAP = 2
const LABEL_SHIFT = (LABEL_LINE + LABEL_GAP) / 2 // centres an icon whose label has gone

function TabContent(p: {
  item: GlassTabItem
  selected: boolean
  active: string
  inactive?: string
  iconSize: number
  labels: boolean
  labelStyle?: StyleProp<TextStyle>
}) {
  const label = useGlassLabelColor()
  const color = p.selected ? p.active : (p.inactive ?? label)
  return (
    <>
      {p.item.icon?.({ focused: p.selected, color, size: p.iconSize })}
      {p.labels && (
        <GlassText style={[s.label, p.labelStyle, { color }]} numberOfLines={1} allowFontScaling={false}>
          {p.item.label}
        </GlassText>
      )}
    </>
  )
}

function DropGlyph(p: {
  icon: (props: GlassTabIconProps) => ReactNode
  label?: string
  labels: boolean
  labelOpacity: Animated.AnimatedInterpolation<number> | Animated.AnimatedMultiplication
  shift: Animated.AnimatedMultiplication | number
  color?: string
  iconSize: number
  labelStyle?: StyleProp<TextStyle>
}) {
  const auto = useGlassLabelColor()
  const c = p.color ?? auto
  return (
    <Animated.View style={[s.glyph, { transform: [{ translateY: p.shift }] }]}>
      {p.icon({ focused: false, color: c, size: p.iconSize })}
      {p.labels && p.label != null && (
        <Animated.Text allowFontScaling={false} numberOfLines={1} style={[s.label, p.labelStyle, { color: c, opacity: p.labelOpacity as never }]}>
          {p.label}
        </Animated.Text>
      )}
    </Animated.View>
  )
}

function SearchField({ options, onClose }: { options: GlassTabSearch; onClose: () => void }) {
  const theme = useGlassTheme()
  const c = useGlassLabelColor()
  const placeholderColor = c === theme.labelOnDark ? 'rgba(255,255,255,0.6)' : 'rgba(60,60,67,0.6)'
  if (options.renderField) return <>{options.renderField({ close: onClose, color: c, placeholderColor })}</>
  return (
    <TextInput
      autoFocus
      placeholder={options.placeholder ?? 'Search'}
      placeholderTextColor={placeholderColor}
      returnKeyType="search"
      onChangeText={options.onChangeText}
      {...options.inputProps}
      style={[s.input, { color: c }, options.inputProps?.style]}
      onSubmitEditing={(e) => {
        options.onSubmit?.(e.nativeEvent.text)
        options.inputProps?.onSubmitEditing?.(e)
        if (options.closeOnSubmit !== false) onClose()
      }}
    />
  )
}

const s = StyleSheet.create({
  wrap: { position: 'absolute' },
  lens: { position: 'absolute' },
  item: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center', gap: LABEL_GAP },
  // iOS 26: 10 pt semibold labels under 24 pt icons
  label: { fontSize: 10, lineHeight: LABEL_LINE, fontWeight: '600', letterSpacing: 0.1 },
  fill: { flex: 1 },
  glyph: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: LABEL_GAP },
  field: { position: 'absolute', top: 0, justifyContent: 'center' },
  input: { fontSize: 17, paddingVertical: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
