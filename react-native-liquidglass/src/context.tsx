import {
  createContext,
  useContext,
  useMemo,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type ReactNode,
  type RefAttributes,
} from 'react'
import { Platform, View, processColor, useColorScheme, type ViewProps } from 'react-native'

/* ---------- Provider: app-wide options ---------- */

export const DEFAULT_BACKDROP_ID = 'liquidglass-backdrop'

/** Colours every component falls back to. Override any of them on a <GlassProvider>. */
export type GlassTheme = {
  /** Selected tabs, prominent glass, the tab bar's search circle. Default system blue. */
  accent: string
  /** Destructive menu items. Default system red. */
  danger: string
  /** Labels on glass over something light. */
  labelOnLight: string
  /** Labels on glass over something dark. */
  labelOnDark: string
  /** The colour of solid-ish panels (menus): an off-white, so their labels read on any page. */
  surface: string
  /** How strongly `surface` shows through the glass, 0 … 1. */
  surfaceAmount: number
  /** A switch's track when on. */
  switchOn: string
  /** A switch's track when off. */
  switchOff: string
}

export const DEFAULT_THEME: Readonly<GlassTheme> = Object.freeze({
  accent: '#0A84FF',
  danger: '#FF453A',
  labelOnLight: '#1c1c1e',
  labelOnDark: '#ffffff',
  surface: '#F7F7F5',
  surfaceAmount: 0.62,
  switchOn: '#34C759',
  switchOff: 'rgba(120,120,128,0.32)',
})

type ProviderValue = {
  /** Use the system Liquid Glass on iOS 26+. */
  preferSystemGlass: boolean
  /** nativeID of the <GlassBackdrop> that Android glass blurs. */
  backdropId: string
  theme: GlassTheme
}

const GlassProviderContext = createContext<ProviderValue>({
  preferSystemGlass: true,
  backdropId: DEFAULT_BACKDROP_ID,
  theme: DEFAULT_THEME,
})

export type GlassProviderProps = {
  /** Use the system Liquid Glass on iOS 26+. Default: the parent provider's, else true. */
  preferSystemGlass?: boolean
  /** Colours for every component inside. Merged over the parent provider's theme. */
  theme?: Partial<GlassTheme>
  /**
   * Which <GlassBackdrop> Android glass blurs. Give each screen its own id when several
   * screens with a backdrop are mounted at once (a stack navigator, tabs).
   */
  backdropId?: string
  children?: ReactNode
}

/**
 * Optional: options for every glass surface inside it. Providers nest: what one leaves out
 * comes from the one around it, so a screen can set its own backdropId and keep the app's theme.
 */
export function GlassProvider({ preferSystemGlass, backdropId, theme, children }: GlassProviderProps) {
  const parent = useContext(GlassProviderContext)
  const merged = useMemo(() => (theme ? { ...parent.theme, ...theme } : parent.theme), [parent.theme, theme])
  const value = useMemo(
    () => ({
      preferSystemGlass: preferSystemGlass ?? parent.preferSystemGlass,
      backdropId: backdropId ?? parent.backdropId,
      theme: merged,
    }),
    [preferSystemGlass, backdropId, merged, parent.preferSystemGlass, parent.backdropId]
  )
  return <GlassProviderContext.Provider value={value}>{children}</GlassProviderContext.Provider>
}

/**
 * What the glass sits on (a wallpaper, a photo, a list …). On Android this is the view glass
 * blurs, on the GPU, so the glass must not be inside it: make the glass a sibling drawn above
 * it. iOS blurs whatever is behind the glass on its own, so there it's a plain View.
 */
export function GlassBackdrop(props: ViewProps) {
  const { backdropId } = useContext(GlassProviderContext)
  return <View collapsable={false} {...props} nativeID={backdropId} />
}

export const useGlassProvider = () => useContext(GlassProviderContext)

/** The theme from the nearest <GlassProvider> (or the defaults). */
export const useGlassTheme = (): GlassTheme => useContext(GlassProviderContext).theme

/** "light" when a colour is light enough to need dark labels on it. */
export function toneOf(color: string): GlassTone {
  const c = processColor(color)
  if (typeof c !== 'number') return 'light'
  const n = c >>> 0
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150 ? 'light' : 'dark'
}

/* ---------- Tone: what colour labels on the glass should be ---------- */

/** What's behind the glass: "dark" gives white labels, "light" gives dark labels. */
export type GlassTone = 'light' | 'dark'

export const GlassToneContext = createContext<GlassTone | null>(null)

export const LABEL = { onDark: '#ffffff', onLight: '#1c1c1e' } as const

/** The tone of the glass this is drawn on (falls back to the colour scheme). */
export function useGlassTone(): GlassTone {
  const tone = useContext(GlassToneContext)
  const scheme = useColorScheme()
  return tone ?? (scheme === 'dark' ? 'dark' : 'light')
}

/** The label colour for the glass this is drawn on. */
export function useGlassLabelColor(): string {
  const theme = useGlassTheme()
  return useGlassTone() === 'dark' ? theme.labelOnDark : theme.labelOnLight
}

/* ---------- Types ---------- */

/** What a ref on a View (and so on every glass component) points at. */
export type ViewRef = ComponentRef<typeof View>

/** A glass component that forwards its ref to the underlying View. */
export type GlassComponent<P> = ForwardRefExoticComponent<P & RefAttributes<ViewRef>>

/* ---------- Platform ---------- */

/**
 * true on iOS 26+, where the system's own Liquid Glass is used. (The app must be built with the
 * iOS 26 SDK; older SDKs fall back to the drawn glass.)
 */
export function supportsSystemGlass(): boolean {
  return Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26
}
