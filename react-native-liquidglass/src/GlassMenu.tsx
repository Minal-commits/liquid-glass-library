import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { Glass, type GlassOwnProps } from './Glass'
import { GlassText } from './GlassText'
import { toneOf, useGlassLabelColor, useGlassTheme } from './context'

/** Spring options for Animated.spring. */
export type GlassSpring = { speed?: number; bounciness?: number }

/** Glass options for one part of a component (its look; layout and children stay the component's). */
export type GlassLook = Partial<
  Pick<
    GlassOwnProps,
    | 'variant'
    | 'tint'
    | 'tintAmount'
    | 'highlight'
    | 'intensity'
    | 'tone'
    | 'touchLight'
    | 'systemGlass'
    | 'bezel'
    | 'thickness'
    | 'ior'
    | 'dispersion'
    | 'backdropId'
    | 'adaptive'
  >
>

/* ---------- Morph: a glass button that grows into a panel ---------- */

/** A size and corner radius. */
export type GlassBox = { w: number; h: number; r: number }

export type GlassMorphProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The closed button. */
  from: GlassBox
  /** The panel it becomes. */
  to: GlassBox
  /** The corner it grows out of. Default "right". */
  anchor?: 'left' | 'right'
  /** Accessible name of the trigger. */
  label: string
  /** What the closed button shows. */
  trigger: ReactNode
  /** The panel's contents. */
  children: ReactNode
  style?: StyleProp<ViewStyle>
  /** Adaptive colour: labels follow what's under the glass (Android). */
  adaptive?: boolean
  /** A colour for the closed button, e.g. a grey shade so it stands out on a light page. */
  tint?: string
  /** How strongly `tint` shows, 0 … 1. */
  tintAmount?: number
  /**
   * The panel's colour. Default: the theme's off-white `surface`, so its labels read on any
   * page. `false` = clear glass whose labels follow what's under it.
   */
  surface?: string | false
  /** How strongly `surface` shows, 0 … 1. Default: the theme's `surfaceAmount`. */
  surfaceAmount?: number
  /** Anything else about the closed button's glass. */
  buttonGlass?: GlassLook
  /** Anything else about the panel's glass. */
  panelGlass?: GlassLook
  /** Extra style for the panel (a shadow, a border …). */
  panelStyle?: StyleProp<ViewStyle>
  /** Gap between the button's top and the panel's. Default 0 (it grows out of the button). */
  offset?: number
  /** How it opens. Default { speed: 14, bounciness: 7 }. */
  openSpring?: GlassSpring
  /** How it closes. Default { speed: 18, bounciness: 2 }. */
  closeSpring?: GlassSpring
  /** Dim the page behind the open panel: a colour, e.g. "rgba(0,0,0,0.15)". Default none. */
  backdropColor?: string
}

/**
 * The button doesn't open a menu, it becomes one: the glass grows out of its corner on a spring
 * and the contents fade in after it. Tapping outside (or the back button) closes it.
 *
 * The morph is one Animated value driving size and fades: no React render per frame. The native
 * glass follows its new size by itself, and its corner radius clamps to a circle while small.
 */
export function GlassMorph({
  open,
  onOpenChange,
  from,
  to,
  anchor = 'right',
  label,
  trigger,
  children,
  style,
  adaptive = false,
  tint,
  tintAmount,
  surface,
  surfaceAmount,
  buttonGlass,
  panelGlass,
  panelStyle,
  offset = 0,
  openSpring,
  closeSpring,
  backdropColor,
}: GlassMorphProps) {
  const theme = useGlassTheme()
  const slot = useRef<ComponentRef<typeof View>>(null)
  const progress = useRef(new Animated.Value(0)).current
  const [shown, setShown] = useState(false)
  const [at, setAt] = useState({ x: 0, y: 0 })
  const win = useWindowDimensions()
  const springs = useRef({ openSpring, closeSpring })
  springs.current = { openSpring, closeSpring }

  const openNow = useRef(open)
  openNow.current = open

  useEffect(() => {
    if (open) {
      slot.current?.measureInWindow((x, y) => {
        // closed again before the measurement came back: stay closed
        if (!openNow.current) return
        setAt({ x, y })
        setShown(true)
        Animated.spring(progress, { toValue: 1, speed: 14, bounciness: 7, ...springs.current.openSpring, useNativeDriver: false }).start()
      })
    } else {
      Animated.spring(progress, { toValue: 0, speed: 18, bounciness: 2, ...springs.current.closeSpring, useNativeDriver: false }).start(
        ({ finished }) => {
          if (finished) setShown(false)
        }
      )
    }
  }, [open, progress])

  const anim = useMemo(
    () => ({
      w: progress.interpolate({ inputRange: [0, 1], outputRange: [from.w, to.w] }),
      h: progress.interpolate({ inputRange: [0, 1], outputRange: [from.h, to.h] }),
      trigger: progress.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }),
      body: progress.interpolate({ inputRange: [0.35, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
    }),
    [progress, from.w, from.h, to.w, to.h]
  )

  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  const side = anchor === 'left' ? at.x : win.width - at.x - from.w

  // a coloured panel has a fixed tone (its labels follow its colour); a clear one adapts
  const panelColor = surface === false ? undefined : (surface ?? theme.surface)
  const panelLook: GlassLook = panelColor
    ? { tint: panelColor, tintAmount: surfaceAmount ?? theme.surfaceAmount, tone: toneOf(panelColor), adaptive: false }
    : { adaptive }

  return (
    <View ref={slot} collapsable={false} style={[{ width: from.w, height: from.h }, style]}>
      <Glass
        adaptive={adaptive}
        tint={tint}
        tintAmount={tintAmount}
        {...buttonGlass}
        radius={from.r}
        onPress={() => onOpenChange(!open)}
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        style={[s.center, { width: from.w, height: from.h, opacity: shown ? 0 : 1 }]}
      >
        {trigger}
      </Glass>

      <Modal visible={shown} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close">
          {backdropColor != null && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: backdropColor, opacity: anim.body }]} />}
        </Pressable>
        <Glass
          {...panelLook}
          {...panelGlass}
          radius={to.r}
          interactive={false}
          accessibilityViewIsModal
          style={[
            { position: 'absolute', top: at.y + offset, [anchor]: side, width: anim.w as never, height: anim.h as never, overflow: 'hidden' },
            panelStyle,
          ]}
        >
          <Animated.View style={[s.center, { position: 'absolute', top: 0, [anchor]: 0, width: from.w, height: from.h, opacity: anim.trigger }]}>
            <Pressable onPress={close} accessibilityLabel={label} accessibilityState={{ expanded: true }} style={[s.center, StyleSheet.absoluteFill]}>
              {trigger}
            </Pressable>
          </Animated.View>
          <Animated.View pointerEvents={open ? 'auto' : 'none'} style={{ position: 'absolute', top: 0, [anchor]: 0, width: to.w, opacity: anim.body }}>
            {children}
          </Animated.View>
        </Glass>
      </Modal>
    </View>
  )
}

/* ---------- Menu rows ---------- */

export type GlassMenuItem = {
  label: string
  /** An icon after the label: a node, or a function given the row's colour. */
  icon?: ReactNode | ((p: { color: string }) => ReactNode)
  /** Red (the theme's `danger`), for destructive actions. */
  danger?: boolean
  /** This row's label colour. */
  color?: string
  /** Shows a tick (with `checks` on the list). */
  checked?: boolean
  disabled?: boolean
  /** Called when this row is chosen (as well as the menu's onSelect). */
  onPress?: () => void
  /** A stable key. Default: label + index. */
  key?: string
}

export type GlassMenuListProps = {
  items: GlassMenuItem[]
  /** Row height. Default 42. */
  itemHeight?: number
  onSelect: (index: number, item: GlassMenuItem) => void
  /**
   * Show ticks before the rows that are `checked`. Like iOS, the tick column only takes room
   * while some row is ticked, so a menu with nothing ticked has no empty gutter.
   */
  checks?: boolean
  /** Space around the rows. Default 6. */
  padding?: number
  /** The pill behind the row under the finger. Default translucent grey. */
  highlightColor?: string
  /** Corner radius of that pill. Default 12. */
  highlightRadius?: number
  /** How much the row under the finger grows. Default 1.03. */
  pressScale?: number
  itemStyle?: StyleProp<ViewStyle>
  labelStyle?: StyleProp<TextStyle>
  /** Draw a row yourself. Return undefined to fall back to the default row. */
  renderItem?: (p: { item: GlassMenuItem; index: number; highlighted: boolean; color: string }) => ReactNode
}

const PAD = 6
const ROW_ACTIONS = [{ name: 'activate' }]

/** A tick drawn from two borders: no SVG, no image. */
const Tick = ({ color }: { color: string }) => <View style={[s.tick, { borderColor: color }]} />

/**
 * Options that work like Apple's: tap one, or press one, slide through the others (the highlight
 * follows the finger on the native driver) and let go on the one you want.
 */
export function GlassMenuList({
  items,
  itemHeight = 42,
  onSelect,
  checks = false,
  padding = PAD,
  highlightColor = 'rgba(127,127,127,0.24)',
  highlightRadius = 12,
  pressScale = 1.03,
  itemStyle,
  labelStyle,
  renderItem,
}: GlassMenuListProps) {
  const [hi, setHi] = useState(-1)
  const color = useGlassLabelColor()
  const theme = useGlassTheme()
  const list = useRef<ComponentRef<typeof View>>(null)
  const box = useRef({ x: 0, y: 0, w: 0, h: 0 })
  const y = useRef(new Animated.Value(0)).current
  const live = useRef({ items, itemHeight, onSelect, padding })
  live.current = { items, itemHeight, onSelect, padding }
  const hiRef = useRef(-1)
  // the tick column only when there's a tick to show
  const gutter = checks && items.some((it) => it.checked)

  const choose = (i: number) => {
    const it = live.current.items[i]
    if (!it || it.disabled) return
    it.onPress?.()
    live.current.onSelect(i, it)
  }

  // which row is under the finger, from page coordinates
  const rowAt = (px: number, py: number) => {
    const b = box.current
    const { items: its, itemHeight: ih, padding: pad } = live.current
    if (px < b.x || px > b.x + b.w || py < b.y || py > b.y + b.h) return -1
    const i = Math.floor((py - b.y - pad) / ih)
    if (i < 0 || i >= its.length) return -1
    return its[i]?.disabled ? -1 : i
  }
  // re-render only when the row under the finger changes, not on every move
  const highlight = (i: number, jump = false) => {
    if (i === hiRef.current) return
    hiRef.current = i
    if (i >= 0) {
      if (jump) y.setValue(i * live.current.itemHeight)
      else Animated.spring(y, { toValue: i * live.current.itemHeight, speed: 40, bounciness: 4, useNativeDriver: true }).start()
    }
    setHi(i)
  }

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const { pageX, pageY } = e.nativeEvent
          list.current?.measure((_x, _y, w, h, bx, by) => {
            box.current = { x: bx, y: by, w, h }
            highlight(rowAt(pageX, pageY), true)
          })
        },
        onPanResponderMove: (e) => highlight(rowAt(e.nativeEvent.pageX, e.nativeEvent.pageY)),
        onPanResponderRelease: (e) => {
          const i = rowAt(e.nativeEvent.pageX, e.nativeEvent.pageY)
          highlight(-1)
          if (i >= 0) choose(i) // whatever you let go on is what you get
        },
        onPanResponderTerminate: () => highlight(-1),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  return (
    <View ref={list} collapsable={false} accessibilityRole="menu" style={{ padding }} {...pan.panHandlers}>
      <Animated.View
        pointerEvents="none"
        style={[
          s.hi,
          {
            top: padding,
            left: padding,
            right: padding,
            height: itemHeight,
            borderRadius: highlightRadius,
            backgroundColor: highlightColor,
            opacity: hi < 0 ? 0 : 1,
            transform: [{ translateY: y }],
          },
        ]}
      />
      {items.map((it, i) => {
        const c = it.color ?? (it.danger ? theme.danger : color)
        const custom = renderItem?.({ item: it, index: i, highlighted: hi === i, color: c })
        return (
          <View
            key={it.key ?? `${it.label}-${i}`}
            accessible
            accessibilityRole="menuitem"
            accessibilityLabel={it.label}
            accessibilityState={{ disabled: !!it.disabled, checked: checks ? !!it.checked : undefined }}
            // touches go through the pan responder; screen readers (iOS and Android) use the action
            accessibilityActions={ROW_ACTIONS}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === 'activate') choose(i)
            }}
            style={[
              s.row,
              { height: itemHeight, opacity: it.disabled ? 0.35 : 1, transform: [{ scale: hi === i ? pressScale : 1 }] },
              itemStyle,
            ]}
          >
            {custom !== undefined ? (
              custom
            ) : (
              <>
                {gutter && <View style={s.check}>{it.checked && <Tick color={c} />}</View>}
                <GlassText numberOfLines={1} style={[s.label, labelStyle, { color: c }]}>
                  {it.label}
                </GlassText>
                {it.icon != null && <View style={s.icon}>{typeof it.icon === 'function' ? it.icon({ color: c }) : it.icon}</View>}
              </>
            )}
          </View>
        )
      })}
    </View>
  )
}

/* ---------- Menu: the two together ---------- */

export type GlassMenuProps = Omit<GlassMorphProps, 'open' | 'onOpenChange' | 'from' | 'to' | 'children'> &
  Omit<GlassMenuListProps, 'onSelect'> & {
    onSelect?: (index: number, item: GlassMenuItem) => void
    /** The closed button: a circle of this size, or a box. Default 40. */
    button?: number | GlassBox
    /** Menu width. Default 214. */
    width?: number
    /** The open panel's corner radius. Default: the button's + 4, at most 24. */
    radius?: number
    /** Close when a row is chosen. Default true. */
    closeOnSelect?: boolean
    /** Controlled open state (optional). */
    open?: boolean
    onOpenChange?: (open: boolean) => void
  }

/**
 * A glass button that morphs into a menu of options. Every part can be changed: the button
 * (size, tint, any glass option), the panel (colour, glass, style, springs), and the rows
 * (height, styles, highlight, or draw them yourself with renderItem).
 */
export function GlassMenu({
  items,
  onSelect,
  button = 40,
  width = 214,
  radius,
  itemHeight = 42,
  checks,
  padding = PAD,
  highlightColor,
  highlightRadius,
  pressScale,
  itemStyle,
  labelStyle,
  renderItem,
  closeOnSelect = true,
  open: openProp,
  onOpenChange,
  ...morph
}: GlassMenuProps) {
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const change = useCallback(
    (o: boolean) => {
      setOpenState(o)
      onOpenChange?.(o)
    },
    [onOpenChange]
  )
  const from = typeof button === 'number' ? { w: button, h: button, r: button / 2 } : button
  const to = { w: width, h: items.length * itemHeight + padding * 2, r: radius ?? Math.min(24, from.r + 4) }
  return (
    <GlassMorph {...morph} open={open} onOpenChange={change} from={from} to={to}>
      <GlassMenuList
        items={items}
        itemHeight={itemHeight}
        checks={checks}
        padding={padding}
        highlightColor={highlightColor}
        highlightRadius={highlightRadius}
        pressScale={pressScale}
        itemStyle={itemStyle}
        labelStyle={labelStyle}
        renderItem={renderItem}
        onSelect={(i, it) => {
          if (closeOnSelect) change(false)
          onSelect?.(i, it)
        }}
      />
    </GlassMorph>
  )
}

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  hi: { position: 'absolute' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  check: { width: 16, alignItems: 'center' },
  tick: { width: 6, height: 11, borderRightWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }], marginTop: -3 },
  label: { flex: 1, fontSize: 16 },
  icon: { width: 22, alignItems: 'center' },
})
