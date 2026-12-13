import { useEffect, type ReactNode } from 'react'
import { GlassTabBar, setGlassTabBarCollapsed, type GlassTabBarProps, type GlassTabIconProps, type GlassTabItem } from './GlassTabBar'

/*
  <GlassTabBar> as a navigator's `tabBar`, for React Navigation's bottom tabs and Expo Router's
  <Tabs> (the same navigator). Typed structurally, so the package doesn't depend on either:
  the props your navigator passes fit.

    // Expo Router
    <Tabs tabBar={(props) => <GlassNavigationTabBar {...props} />} screenOptions={{ headerShown: false }} />

    // React Navigation
    <Tab.Navigator tabBar={(props) => <GlassNavigationTabBar {...props} />} screenOptions={{ headerShown: false }}>

  Titles (`title` / `tabBarLabel`), icons (`tabBarIcon`), `tabBarAccessibilityLabel`, the
  `tabPress` and `tabLongPress` events and preventDefault all behave as with the default bar.
*/

type Route = { key: string; name: string; params?: object }

/** The parts of BottomTabBarProps the bar uses. */
export type GlassNavigationTabBarProps = Omit<GlassTabBarProps, 'items' | 'index' | 'onSelect' | 'onLongPress' | 'bottom' | 'backdropId'> & {
  state: { index: number; routes: Route[] }
  descriptors: Record<
    string,
    {
      options: {
        title?: string
        tabBarLabel?: unknown
        tabBarIcon?: (props: GlassTabIconProps) => ReactNode
        tabBarAccessibilityLabel?: string
      }
    }
  >
  navigation: {
    emit: (event: { type: 'tabPress' | 'tabLongPress'; target: string; canPreventDefault?: boolean }) => unknown
    navigate: (...args: never[]) => void
  }
  insets: { bottom: number; left?: number; right?: number }
  /**
   * The <GlassBackdrop> nativeID the bar bends: a fixed id, or one per route (give each screen
   * its own <GlassProvider backdropId>). Default: the provider's.
   */
  backdropId?: string | ((routeName: string) => string)
  /** Melt the drop back in when the tab changes. Default true. */
  resetOnTabChange?: boolean
}

export function GlassNavigationTabBar({
  state,
  descriptors,
  navigation,
  insets,
  backdropId,
  resetOnTabChange = true,
  ...options
}: GlassNavigationTabBarProps) {
  const active = state.routes[state.index]

  useEffect(() => {
    if (resetOnTabChange) setGlassTabBarCollapsed(false)
  }, [active?.key, resetOnTabChange])

  const items: GlassTabItem[] = state.routes.map((route) => {
    const o = descriptors[route.key]?.options ?? {}
    const icon = o.tabBarIcon
    return {
      key: route.key,
      label: typeof o.tabBarLabel === 'string' ? o.tabBarLabel : (o.title ?? route.name),
      icon: icon ? (p) => icon(p) : undefined,
      accessibilityLabel: o.tabBarAccessibilityLabel,
    }
  })

  const navigate = navigation.navigate as unknown as (name: string, params?: object) => void

  const onSelect = (i: number) => {
    const route = state.routes[i]
    if (!route) return
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true }) as { defaultPrevented?: boolean } | undefined
    if (i !== state.index && !event?.defaultPrevented) navigate(route.name, route.params)
  }
  const onLongPress = (i: number) => {
    const route = state.routes[i]
    if (route) navigation.emit({ type: 'tabLongPress', target: route.key })
  }

  return (
    <GlassTabBar
      {...options}
      items={items}
      index={state.index}
      onSelect={onSelect}
      onLongPress={onLongPress}
      bottom={insets.bottom}
      // keep clear of the side safe areas (a notch in landscape)
      inset={(options.inset ?? 16) + Math.max(insets.left ?? 0, insets.right ?? 0)}
      backdropId={typeof backdropId === 'function' ? (active ? backdropId(active.name) : undefined) : backdropId}
    />
  )
}
