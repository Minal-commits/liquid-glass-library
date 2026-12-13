// Liquid Glass for React Native, drawn natively through Nitro.
export { Glass, SYSTEM_BLUE } from './Glass'
export type { GlassProps, GlassOwnProps, GlassVariant } from './Glass'

export { GlassCard } from './GlassCard'
export type { GlassCardProps } from './GlassCard'

export { GlassButton } from './GlassButton'
export type { GlassButtonProps, GlassButtonSize, GlassButtonMetrics } from './GlassButton'

export { GlassSwitch } from './GlassSwitch'
export type { GlassSwitchProps, GlassSwitchMetrics } from './GlassSwitch'

export { GlassMenu, GlassMenuList, GlassMorph } from './GlassMenu'
export type { GlassMenuProps, GlassMenuListProps, GlassMenuItem, GlassMorphProps, GlassBox, GlassLook, GlassSpring } from './GlassMenu'

export {
  GlassTabBar,
  setGlassTabBarCollapsed,
  useGlassTabBarCollapsed,
  useGlassTabBarScroll,
} from './GlassTabBar'
export type {
  GlassTabBarProps,
  GlassTabItem,
  GlassTabIconProps,
  GlassTabSearch,
  GlassTabAccessory,
  GlassTabSpring,
} from './GlassTabBar'
export { GlassBottomSheet, GlassBottomSheetScrollView } from './GlassBottomSheet'
export type { GlassBottomSheetProps, GlassBottomSheetRef, GlassSheetDetent } from './GlassBottomSheet'

export { GlassNavigationTabBar } from './GlassNavigationTabBar'
export type { GlassNavigationTabBarProps } from './GlassNavigationTabBar'

export { GlassText } from './GlassText'

export {
  GlassProvider,
  GlassBackdrop,
  useGlassTone,
  useGlassLabelColor,
  useGlassTheme,
  DEFAULT_THEME,
  supportsSystemGlass,
  DEFAULT_BACKDROP_ID,
} from './context'
export type { GlassProviderProps, GlassTheme, GlassTone, ViewRef } from './context'

export {
  GLASS_DEFAULTS,
  getGlassSettings,
  setGlassSettings,
  resetGlassSettings,
  subscribeGlassSettings,
  isGlassDefault,
  useGlassSettings,
} from './settings'
export type { GlassSettings } from './settings'

// the raw native surface, for custom compositions
export { NativeGlassView } from './NativeGlassView'
export type { GlassViewRef } from './NativeGlassView'
export type { GlassViewProps, GlassViewMethods, GlassStyle, GlassScheme } from './specs/GlassView.nitro'
