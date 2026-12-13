import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react'
import {
  Animated,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  useColorScheme,
  useWindowDimensions,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { Glass } from './Glass'
import type { GlassLook } from './GlassMenu'
import { toneOf, useGlassTheme } from './context'

/*
  A sheet that slides up from the bottom, like iOS's sheet presentation:

    - it rests at detents ("medium" ≈ half the screen, "large" ≈ the full height, or your own),
      and snaps between them on release, following the flick;
    - below the top detent it floats as clear glass, inset from the screen's edges (iOS 26);
      dragged to the top detent it reaches the edges and fills in with an opaque surface;
    - its labels follow its surface colour (dark on the off-white, white on dark), so they read
      over any page; with `surface={false}` it's clear glass and they follow what's under it;
    - drag it down, tap outside it or press back to dismiss it;
    - inside a <GlassBottomSheetScrollView>, the list scrolls until it reaches the top, and then
      the drag moves the sheet.

  One Animated value drives it all: `pos`, the visible height. The sheet's height, how far it
  slides off screen, its inset, the surface and the dimming are all interpolated from it.
*/

/** Where a sheet can rest: "medium" (half the screen), "large" (full height), or a height. */
export type GlassSheetDetent = 'medium' | 'large' | number

export type GlassBottomSheetProps = {
  /** Whether the sheet is shown. */
  open: boolean
  /** Called when the sheet asks to open or close (swiped down, tapped outside, back button). */
  onOpenChange: (open: boolean) => void
  children?: ReactNode

  /**
   * Where it rests, smallest first. A number up to 1 is a fraction of the screen's height, above
   * 1 a height in points. Default ["medium", "large"].
   */
  detents?: GlassSheetDetent[]
  /** The detent it opens at (an index into `detents`). Default 0. */
  initialDetent?: number
  /** Called when it settles at another detent. */
  onDetentChange?: (index: number) => void

  /** The handle at the top: a bar you can drag, and tap to switch detents. Default true. */
  grabber?: boolean
  /** Height of the handle's touch area. Default 28. */
  handleHeight?: number
  /** Style of the handle's area. */
  handleStyle?: StyleProp<ViewStyle>
  /** Style of the bar inside it (width, colour …). */
  handleIndicatorStyle?: StyleProp<ViewStyle>
  /** Draw the handle yourself (it keeps its gesture). Given the label colour for the sheet. */
  renderHandle?: (p: { color: string }) => ReactNode
  /** Dragging the handle moves the sheet. Default true. */
  enableHandlePanningGesture?: boolean
  /** Dragging the content (outside a scrolled list) moves the sheet. Default true. */
  enableContentPanningGesture?: boolean
  /** Whether swiping down, tapping outside or the back button close it. Default true. */
  dismissible?: boolean
  /**
   * The largest detent that leaves the page behind undimmed (and, with `modal={false}`, usable).
   * Default: none, the page is always dimmed.
   */
  undimmedDetent?: number
  /** The dimming colour. Default "rgba(0,0,0,0.25)". */
  dimColor?: string
  /**
   * Show it in a Modal (default), above everything. `false` draws it where it is in the tree: put
   * it last in a full-screen view. Use that for an undimmed detent the page under it reacts to.
   */
  modal?: boolean

  /** Float inset from the screen's edges below the top detent, like iOS 26. Default true. */
  floating?: boolean
  /** How far it floats from the edges. Default 8. */
  floatingInset?: number
  /** Corner radius. Default 32. */
  radius?: number
  /**
   * The sheet's colour: it shows through the glass below the top detent and fills in at the top.
   * Labels on the sheet (GlassText) pick dark or white from it. Default: the theme's `surface`
   * (dark mode: #1C1C1E). `false` = clear glass whose labels follow what's under it.
   */
  surface?: string | false
  /** How strongly `surface` shows below the top detent, 0 … 1. Default: the theme's `surfaceAmount`. */
  surfaceAmount?: number
  /** Anything else about its glass (tint, intensity, adaptive …). */
  glass?: GlassLook

  /** Space to leave above the top detent: pass your safe area's top. Default: the status bar. */
  topInset?: number
  /** Padding under the content: pass your safe area's bottom. Default 0. */
  bottomInset?: number
  /** Rise above the keyboard. Default true. */
  keyboardAvoiding?: boolean

  /** Style of the sheet's content area. */
  contentStyle?: StyleProp<ViewStyle>
  /** Screen-reader name of the sheet. Default "Sheet". */
  accessibilityLabel?: string
}

/** Methods on a GlassBottomSheet's ref. */
export type GlassBottomSheetRef = {
  /** Move to a detent (an index into `detents`). */
  snapTo: (index: number) => void
  /** Slide it away, then call onOpenChange(false). */
  dismiss: () => void
}

const SPRING = { stiffness: 320, damping: 32, mass: 1, overshootClamping: false }

/* ---- the sheet tells a GlassBottomSheetScrollView's scroll position to its drag ---- */

type SheetScroll = { y: number; inside: boolean }
const SheetScrollContext = createContext<SheetScroll | null>(null)

/**
 * A ScrollView for content inside a GlassBottomSheet: it scrolls until it reaches the top, then
 * dragging down moves the sheet. Dragging up first expands the sheet to its top detent.
 */
export const GlassBottomSheetScrollView = forwardRef<ComponentRef<typeof ScrollView>, ScrollViewProps>(
  function GlassBottomSheetScrollView({ onScroll, ...rest }, ref) {
    const scroll = useContext(SheetScrollContext)
    useEffect(() => {
      if (!scroll) return
      scroll.inside = true
      return () => {
        scroll.inside = false
        scroll.y = 0
      }
    }, [scroll])
    return (
      <ScrollView
        ref={ref}
        scrollEventThrottle={16}
        {...rest}
        onScroll={(e) => {
          if (scroll) scroll.y = e.nativeEvent.contentOffset.y
          onScroll?.(e)
        }}
      />
    )
  }
)

/* ---- the sheet ---- */

/**
 * An iOS-style bottom sheet made of glass.
 *
 * ```tsx
 * <GlassBottomSheet open={open} onOpenChange={setOpen}>
 *   <GlassText>Hello</GlassText>
 * </GlassBottomSheet>
 * ```
 */
export const GlassBottomSheet = forwardRef<GlassBottomSheetRef, GlassBottomSheetProps>(function GlassBottomSheet(
  {
    open,
    onOpenChange,
    children,
    detents = DEFAULT_DETENTS,
    initialDetent = 0,
    onDetentChange,
    grabber = true,
    handleHeight = 28,
    handleStyle,
    handleIndicatorStyle,
    renderHandle,
    enableHandlePanningGesture = true,
    enableContentPanningGesture = true,
    dismissible = true,
    undimmedDetent,
    dimColor = 'rgba(0,0,0,0.25)',
    modal = true,
    floating = true,
    floatingInset = 8,
    radius = 32,
    surface,
    surfaceAmount,
    glass,
    topInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 50,
    bottomInset = 0,
    keyboardAvoiding = true,
    contentStyle,
    accessibilityLabel = 'Sheet',
  },
  ref
) {
  const { height: screenH } = useWindowDimensions()
  const theme = useGlassTheme()
  const dark = useColorScheme() === 'dark'

  /* ---- detent heights, smallest first ---- */
  const heights = useMemo(() => {
    const top = screenH - topInset - 10
    const list = detents
      .map((d) => (d === 'large' ? top : d === 'medium' ? screenH * 0.5 : d <= 1 ? screenH * d : d))
      .map((h) => Math.max(40, Math.min(top, h)))
      .sort((a, b) => a - b)
    return list.length ? list : [screenH * 0.5]
  }, [detents, screenH, topInset])
  const minH = heights[0]!
  const maxH = heights[heights.length - 1]!
  // below the second-highest detent it floats; at a full-height top detent it reaches the edges
  const lowH = heights.length > 1 ? heights[heights.length - 2]! : 0
  const reachesEdges = maxH >= screenH * 0.8
  const margin = floating ? floatingInset : 0

  /* ---- state: shown (mounted), the detent it's at, and the live visible height ---- */
  const [shown, setShown] = useState(false)
  const pos = useRef(new Animated.Value(0)).current
  const posNow = useRef(0)
  const detent = useRef(-1)
  const scroll = useRef<SheetScroll>({ y: 0, inside: false }).current
  useEffect(() => {
    const id = pos.addListener(({ value }) => {
      posNow.current = value
    })
    return () => pos.removeListener(id)
  }, [pos])

  // the latest props, for the gesture handlers (created once)
  const live = useRef({ heights, dismissible, onOpenChange, onDetentChange })
  live.current = { heights, dismissible, onOpenChange, onDetentChange }

  const moveTo = useCallback(
    (index: number, velocity = 0) => {
      const hs = live.current.heights
      const i = Math.max(0, Math.min(hs.length - 1, index))
      Animated.spring(pos, { toValue: hs[i]!, velocity, ...SPRING, useNativeDriver: false }).start()
      if (i !== detent.current) {
        detent.current = i
        live.current.onDetentChange?.(i)
      }
    },
    [pos]
  )

  /** Slide away; `ask` = the sheet decided to close (a swipe, a tap outside), so tell the parent. */
  const slideAway = useCallback(
    (ask: boolean, velocity = 0) => {
      detent.current = -1
      Keyboard.dismiss()
      Animated.spring(pos, { toValue: 0, velocity, ...SPRING, overshootClamping: true, useNativeDriver: false }).start(
        ({ finished }) => {
          if (finished) setShown(false)
        }
      )
      if (ask) live.current.onOpenChange(false)
    },
    [pos]
  )

  const requestClose = useCallback(() => {
    if (live.current.dismissible) slideAway(true)
  }, [slideAway])

  useImperativeHandle(ref, () => ({ snapTo: (i: number) => moveTo(i), dismiss: () => slideAway(true) }), [moveTo, slideAway])

  /* ---- open and close from the prop ---- */
  useEffect(() => {
    if (open) {
      setShown(true)
      scroll.y = 0
      moveTo(initialDetent)
    } else if (detent.current !== -1) {
      slideAway(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // the screen turned or the detents changed: stay at the same detent
  useEffect(() => {
    if (open && detent.current >= 0) moveTo(detent.current)
  }, [heights, open, moveTo])

  /* ---- dragging: one set of steps, used by the handle and by the content ---- */
  const gesture = useMemo(() => {
    let start = 0
    const begin = () => {
      pos.stopAnimation()
      start = posNow.current
    }
    const move = (dy: number) => {
      const { heights: hs, dismissible: canClose } = live.current
      const lo = hs[0]!
      const hi = hs[hs.length - 1]!
      let p = start - dy
      // past the ends it resists, like a rubber band
      if (p > hi) p = hi + (p - hi) * 0.3
      if (p < lo && !canClose) p = lo - (lo - p) * 0.3
      pos.setValue(Math.max(0, p))
    }
    const end = (vy: number) => {
      const { heights: hs, dismissible: canClose } = live.current
      const v = -vy * 1000 // points a second, up is positive (gesture vy is per ms)
      const projected = posNow.current + v * 0.15
      if (canClose && (projected < hs[0]! * 0.5 || (v < -1600 && posNow.current < hs[0]!))) {
        slideAway(true, v)
        return
      }
      let best = 0
      hs.forEach((h, i) => {
        if (Math.abs(h - projected) < Math.abs(hs[best]! - projected)) best = i
      })
      moveTo(best, v)
    }
    const cancel = () => moveTo(Math.max(0, detent.current))
    return { begin, move, end, cancel }
  }, [pos, moveTo, slideAway])

  const gestures = useRef({ handle: enableHandlePanningGesture, content: enableContentPanningGesture })
  gestures.current = { handle: enableHandlePanningGesture, content: enableContentPanningGesture }

  // the handle: claims the touch as soon as it starts, so a drag on it always moves the sheet,
  // whatever the content or a list is doing. A tap switches detents, like iOS's grabber.
  const handlePan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => gestures.current.handle,
        onMoveShouldSetPanResponder: () => gestures.current.handle,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: gesture.begin,
        onPanResponderMove: (_e, g) => gesture.move(g.dy),
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dy) < 6 && Math.abs(g.dx) < 6) {
            const last = live.current.heights.length - 1
            const i = Math.max(0, detent.current)
            moveTo(i >= last ? 0 : i + 1) // tap: up one detent, from the top back to the first
          } else gesture.end(g.vy)
        },
        onPanResponderTerminate: gesture.cancel,
      }),
    [gesture, moveTo]
  )

  // the content: a vertical drag moves the sheet, but a list inside keeps it while it can scroll
  const contentPan = useMemo(() => {
    const vertical = (dx: number, dy: number) => Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx) * 1.2
    const sheetTakes = (dy: number) => {
      const top = live.current.heights[live.current.heights.length - 1]!
      if (dy < 0) return posNow.current < top - 0.5 // dragging up expands the sheet first
      return !scroll.inside || scroll.y <= 0 // dragging down once the list is at its top
    }
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => gestures.current.content && vertical(g.dx, g.dy) && sheetTakes(g.dy),
      onMoveShouldSetPanResponder: (_e, g) => gestures.current.content && vertical(g.dx, g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: gesture.begin,
      onPanResponderMove: (_e, g) => gesture.move(g.dy),
      onPanResponderRelease: (_e, g) => gesture.end(g.vy),
      onPanResponderTerminate: gesture.cancel,
    })
  }, [gesture, scroll])

  /* ---- keyboard ---- */
  // the sheet rises above the keyboard (lift); one too tall for the space that's left gets shorter
  // (squeeze), so its top, with the field the keyboard is for, never goes off screen
  const lift = useRef(new Animated.Value(0)).current
  const squeeze = useRef(new Animated.Value(0)).current
  const kbHeight = useRef(0)
  const fitKeyboard = useCallback(
    (duration: number) => {
      const kb = kbHeight.current
      const h = heights[Math.max(0, Math.min(heights.length - 1, detent.current))] ?? maxH
      const room = screenH - topInset - 10 - kb
      const over = kb > 0 ? Math.max(0, h - room) : 0
      Animated.parallel([
        Animated.timing(lift, { toValue: kb, duration, useNativeDriver: false }),
        Animated.timing(squeeze, { toValue: over, duration, useNativeDriver: false }),
      ]).start()
    },
    [heights, maxH, screenH, topInset, lift, squeeze]
  )
  const fitLatest = useRef(fitKeyboard)
  fitLatest.current = fitKeyboard
  useEffect(() => {
    if (!shown || !keyboardAvoiding) return
    const ios = Platform.OS === 'ios'
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      kbHeight.current = e.endCoordinates.height
      fitLatest.current(ios ? e.duration || 250 : 160)
    })
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => {
      kbHeight.current = 0
      fitLatest.current(ios ? e.duration || 250 : 160)
    })
    return () => {
      show.remove()
      hide.remove()
      kbHeight.current = 0
      fitLatest.current(0)
    }
  }, [shown, keyboardAvoiding])

  /* ---- everything else follows pos ---- */
  const anim = useMemo(() => {
    const clamp = 'clamp' as const
    // height: never shorter than the smallest detent (below it, it slides down instead)
    const height = Animated.subtract(
      pos.interpolate({ inputRange: [0, minH, maxH, maxH + 400], outputRange: [minH, minH, maxH, maxH + 120], extrapolate: clamp }),
      squeeze
    )
    const slide = pos.interpolate({ inputRange: [0, minH], outputRange: [minH + margin + 40, 0], extrapolate: clamp })
    // towards a full-height top detent: the inset closes and the surface fills in
    const toTop = reachesEdges
      ? heights.length > 1
        ? pos.interpolate({ inputRange: [lowH, maxH], outputRange: [0, 1], extrapolate: clamp })
        : pos.interpolate({ inputRange: [0, 1], outputRange: [1, 1] })
      : pos.interpolate({ inputRange: [0, 1], outputRange: [0, 0] })
    const inset = Animated.multiply(Animated.add(1, Animated.multiply(toTop, -1)), margin)
    const undimmedH = undimmedDetent != null ? heights[Math.max(0, Math.min(heights.length - 1, undimmedDetent))]! : 0
    const nextH = heights.find((h) => h > undimmedH) ?? undimmedH + 1
    const dim =
      undimmedDetent != null
        ? pos.interpolate({ inputRange: [undimmedH, nextH], outputRange: [0, 1], extrapolate: clamp })
        : pos.interpolate({ inputRange: [0, minH], outputRange: [0, 1], extrapolate: clamp })
    const bottom = Animated.add(inset, lift)
    return { height, slide, toTop, inset, bottom, dim, dimmed: undimmedDetent == null }
  }, [pos, lift, squeeze, minH, maxH, lowH, margin, reachesEdges, heights, undimmedDetent])

  const fill = surface === false ? null : (surface ?? (dark ? '#1C1C1E' : theme.surface))
  // one tone for everything on the sheet: from its colour, else what's under it (Android) or the scheme
  const tone = fill != null ? toneOf(fill) : dark ? 'dark' : 'light'
  const grabberColor = tone === 'dark' ? '#ffffff' : '#000000'
  const restAmount = Math.max(0, Math.min(1, surfaceAmount ?? theme.surfaceAmount))
  const fillOpacity = useMemo(
    () => anim.toTop.interpolate({ inputRange: [0, 1], outputRange: [restAmount, 1], extrapolate: 'clamp' }),
    [anim.toTop, restAmount]
  )

  if (!shown) return null

  const sheet = (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* the page behind: dimmed, and a tap closes the sheet */}
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: dimColor, opacity: anim.dim }]}
        pointerEvents={anim.dimmed || modal ? 'auto' : 'none'}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} accessibilityLabel="Close" accessibilityRole="button" />
      </Animated.View>

      <Animated.View
        accessibilityViewIsModal
        accessibilityLabel={accessibilityLabel}
        onAccessibilityEscape={requestClose}
        style={{
          position: 'absolute',
          left: anim.inset,
          right: anim.inset,
          bottom: anim.bottom,
          height: anim.height,
          transform: [{ translateY: anim.slide }],
        }}
      >
        <Glass
          {...(fill != null ? { tone, adaptive: false } : { adaptive: true })}
          {...glass}
          radius={radius}
          style={s.glass}
        >
          <SheetScrollContext.Provider value={scroll}>
            {fill != null && (
              <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: fill, opacity: fillOpacity }]} />
            )}
            {grabber && (
              <View
                {...handlePan.panHandlers}
                hitSlop={HANDLE_SLOP}
                style={[s.handle, { height: handleHeight }, handleStyle]}
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel="Sheet grabber"
                accessibilityHint="Swipe up or down to resize the sheet"
                accessibilityActions={GRABBER_ACTIONS}
                onAccessibilityAction={(e) => {
                  const i = Math.max(0, detent.current)
                  if (e.nativeEvent.actionName === 'increment') moveTo(i + 1)
                  else if (e.nativeEvent.actionName === 'decrement') {
                    if (i === 0) requestClose()
                    else moveTo(i - 1)
                  } else if (e.nativeEvent.actionName === 'escape') requestClose()
                }}
              >
                {renderHandle ? (
                  renderHandle({ color: grabberColor })
                ) : (
                  <View style={[s.indicator, { backgroundColor: grabberColor }, handleIndicatorStyle]} />
                )}
              </View>
            )}
            <View {...contentPan.panHandlers} style={[s.content, { paddingBottom: bottomInset }, contentStyle]}>
              {children}
            </View>
          </SheetScrollContext.Provider>
        </Glass>
      </Animated.View>
    </View>
  )

  if (!modal) return sheet
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={requestClose}>
      {sheet}
    </Modal>
  )
})

const DEFAULT_DETENTS: GlassSheetDetent[] = ['medium', 'large']
const HANDLE_SLOP = { top: 8, bottom: 4, left: 0, right: 0 }
const GRABBER_ACTIONS = [{ name: 'increment' }, { name: 'decrement' }, { name: 'escape' }]

const s = StyleSheet.create({
  glass: { flex: 1, overflow: 'hidden' },
  handle: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  indicator: { width: 36, height: 5, borderRadius: 2.5, opacity: 0.35 },
  content: { flex: 1 },
})
