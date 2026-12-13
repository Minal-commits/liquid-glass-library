import { useRef, useState, type ReactNode } from 'react'
import { Animated, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import {
  Glass,
  GlassBackdrop,
  GlassProvider,
  GlassText,
  useGlassTabBarCollapsed,
  useGlassTabBarScroll,
} from '@minalranjit/react-native-liquidglass'
import { skyOf } from '../weather/conditions'
import { Sky } from './Sky'
import { space, type } from './theme'

/** The nativeID of a tab's backdrop: the tab bar bends whichever page is showing. */
export const pageBackdrop = (route: string) => `page-${route}`

export const HEADER_TOP = 8
export const BUTTON = 44
/** Kept for screens that import them: the spacing scale lives in theme.ts. */
export const EDGE = space.edge
export const GAP = space.gap

type PageProps = {
  route: string
  /** The large title. Leave it out when the page draws its own header (Today's hero). */
  title?: string
  /** The sky behind the page. */
  sky: { code: number; isDay: boolean }
  /** Top right (a menu …). It scrolls with the header. */
  headerRight?: ReactNode
  /** Shown in a small glass pill at the top once the tab bar has pulled away (scrolled down). */
  compactTitle?: string
  onRefresh?: () => Promise<void>
  children: ReactNode
}

/**
 * A tab's page: its own backdrop (the sky, which every glass surface on it bends), a large title
 * with an optional menu, pull to refresh, and scrolling that pulls the tab bar's search away.
 * Content scrolling up under the status bar fades into the sky instead of hitting a hard edge.
 */
export function Page({ route, title, sky, headerRight, compactTitle, onRefresh, children }: PageProps) {
  const insets = useSafeAreaInsets()
  const onCollapse = useGlassTabBarScroll()
  const [refreshing, setRefreshing] = useState(false)
  const colors = skyOf(sky.code, sky.isDay)
  const ink = colors.dark ? '#fff' : '#0b1b2b'

  // the header's glass can't be inside the backdrop it bends, so it floats above and follows the
  // scroll on the native driver
  const scrollY = useRef(new Animated.Value(0)).current
  const follow = useRef(Animated.multiply(scrollY, -1)).current
  const onScroll = useRef(
    Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true, listener: onCollapse })
  ).current

  const refresh = onRefresh
    ? async () => {
        setRefreshing(true)
        try {
          await onRefresh()
        } finally {
          setRefreshing(false)
        }
      }
    : undefined

  return (
    <GlassProvider backdropId={pageBackdrop(route)}>
      <View style={[s.screen, { backgroundColor: colors.top }]}>
        {/* the backdrop is the sky alone: every card scrolls above it and bends it */}
        <GlassBackdrop style={StyleSheet.absoluteFill}>
          <Sky code={sky.code} isDay={sky.isDay} />
        </GlassBackdrop>
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          refreshControl={
            refresh ? (
              <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={ink} progressViewOffset={insets.top} />
            ) : undefined
          }
          contentContainerStyle={[s.content, { paddingTop: insets.top + HEADER_TOP, paddingBottom: insets.bottom + 120 }]}
        >
          {title != null && (
            <Text style={[s.title, { color: ink }]} numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
          )}
          {children}
        </Animated.ScrollView>

        {/* scroll edge: the sky's own colour fades over content passing under the status bar
            (it ends where the page starts, so nothing at rest is covered) */}
        <View pointerEvents="none" style={[s.edge, { height: insets.top + HEADER_TOP }]}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.top} stopOpacity={1} />
                <Stop offset="0.55" stopColor={colors.top} stopOpacity={0.85} />
                <Stop offset="1" stopColor={colors.top} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#edge)" />
          </Svg>
        </View>

        {headerRight != null && (
          <Animated.View style={[s.right, { top: insets.top + HEADER_TOP, transform: [{ translateY: follow }] }]}>
            {headerRight}
          </Animated.View>
        )}

        {compactTitle != null && <CompactTitle title={compactTitle} top={insets.top + 4} />}
      </View>
    </GlassProvider>
  )
}

/** Its own component, so pulling the tab bar away re-renders this pill and not the whole page. */
function CompactTitle({ title, top }: { title: string; top: number }) {
  if (!useGlassTabBarCollapsed()) return null
  return (
    <View pointerEvents="none" style={[s.compact, { top }]}>
      <Glass adaptive style={s.compactGlass}>
        <GlassText style={s.compactText} numberOfLines={1}>
          {title}
        </GlassText>
      </Glass>
    </View>
  )
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: space.edge, gap: space.gap },
  // the title's line is as tall as the header button, so they line up
  title: { ...type.largeTitle, lineHeight: BUTTON, paddingRight: BUTTON + 12, marginBottom: 4 },
  edge: { position: 'absolute', top: 0, left: 0, right: 0 },
  right: { position: 'absolute', right: space.edge },
  compact: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  compactGlass: { paddingHorizontal: 16, height: 34, justifyContent: 'center' },
  compactText: { ...type.subhead, fontWeight: '700' },
})
