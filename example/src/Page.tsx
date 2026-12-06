import { useRef, type ReactNode } from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GlassBackdrop, GlassMenu, GlassProvider, useGlassLabelColor, useGlassTabBarScroll } from '@minalranjit/react-native-liquidglass'
import { Icon, type IconName } from './Icons'

/** The nativeID of a page's backdrop: the tab bar bends whichever page is showing. */
export const pageBackdrop = (route: string) => `page-${route}`

const HEADER_TOP = 12 // from the safe area to the title and the ⋯
const BUTTON = 44

const ACTIONS: { label: string; icon: IconName; danger?: boolean }[] = [
  { label: 'Select', icon: 'select' },
  { label: 'Share', icon: 'share' },
  { label: 'Favourite', icon: 'favourite' },
  { label: 'Delete', icon: 'delete', danger: true },
]

/** The ⋯ drawn in whatever colour reads on the glass under it. */
function MoreGlyph() {
  return <Icon name="more" size={24} strokeWidth={3.2} color={useGlassLabelColor()} />
}

/**
 * A tab's page: its own backdrop (what the glass on it bends), a big title, and an adaptive ⋯
 * menu in its header. Scrolling it pulls the tab bar's search away.
 */
export function Page({ route, title, children }: { route: string; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const onCollapse = useGlassTabBarScroll()

  // the ⋯ belongs to the header: it scrolls away with the title. It can't sit inside the page
  // (glass can't bend the view it's part of), so it floats above and follows the scroll on the
  // native driver, frame for frame.
  const scrollY = useRef(new Animated.Value(0)).current
  const follow = useRef(Animated.multiply(scrollY, -1)).current
  const onScroll = useRef(
    Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true, listener: onCollapse })
  ).current

  return (
    <GlassProvider backdropId={pageBackdrop(route)}>
      <View style={s.screen}>
        <GlassBackdrop style={s.backdrop}>
          <Animated.ScrollView
            onScroll={onScroll}
            scrollEventThrottle={16}
            contentContainerStyle={{ paddingTop: insets.top + HEADER_TOP, paddingBottom: insets.bottom + 120, paddingHorizontal: 16 }}
          >
            <Text style={s.h1}>{title}</Text>
            {children}
          </Animated.ScrollView>
        </GlassBackdrop>

        {/* the dots don't open a menu: they become one (an off-white panel by default) */}
        <Animated.View style={[s.more, { top: insets.top + HEADER_TOP, transform: [{ translateY: follow }] }]}>
          <GlassMenu
            adaptive
            label="More"
            tint="#8E8E93"
            tintAmount={0.22}
            button={BUTTON}
            width={220}
            itemHeight={46}
            trigger={<MoreGlyph />}
            items={ACTIONS.map((a) => ({
              label: a.label,
              danger: a.danger,
              icon: ({ color }) => <Icon name={a.icon} size={18} color={color} />,
            }))}
          />
        </Animated.View>
      </View>
    </GlassProvider>
  )
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF9F6' },
  backdrop: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: '#FAF9F6' },
  // the title's line is as tall as the ⋯ button and starts where it does, so they line up
  h1: { fontSize: 34, lineHeight: BUTTON, fontWeight: '800', color: '#111', letterSpacing: -0.6, marginBottom: 14, paddingRight: BUTTON + 12 },
  h2: { fontSize: 22, fontWeight: '800', color: '#111', letterSpacing: -0.3, marginTop: 22, marginBottom: 10 },
  more: { position: 'absolute', right: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 },
  cover: { borderRadius: 18, backgroundColor: '#e5e5ea' },
  tileTitle: { fontSize: 17, fontWeight: '700', color: '#111', marginTop: 8 },
  tileSub: { fontSize: 14, color: '#8a8a8e', marginTop: 1 },
})
