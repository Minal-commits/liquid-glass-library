import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Glass,
  GlassBottomSheet,
  GlassBottomSheetScrollView,
  GlassText,
  useGlassLabelColor,
  useGlassTheme,
  useGlassTone,
} from '@minalranjit/react-native-liquidglass'
import { Icon } from './ui/Icons'
import { searchCities, type City } from './weather/api'
import { space, type } from './ui/theme'
import { useToast } from './ui/Toast'
import { useWeather } from './weather/store'

/* City search: the tab bar's search field and the "Add city" sheet both use it. */

/** Cities matching `query`, fetched 300 ms after typing stops. */
export function useCitySearch(query: string) {
  const [state, setState] = useState<{ results: City[]; loading: boolean; error?: string }>({ results: [], loading: false })
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setState({ results: [], loading: false })
      return
    }
    const abort = new AbortController()
    setState((s) => ({ ...s, loading: true, error: undefined }))
    const t = setTimeout(() => {
      searchCities(q, abort.signal)
        .then((results) => setState({ results, loading: false }))
        .catch((e: unknown) => {
          if (!abort.signal.aborted) setState({ results: [], loading: false, error: e instanceof Error ? e.message : 'Search failed' })
        })
    }, 300)
    return () => {
      clearTimeout(t)
      abort.abort()
    }
  }, [query])
  return state
}

/** The results, as rows on whatever glass they're drawn on. */
export function CityResults({ query, onPick }: { query: string; onPick: (city: City) => void }) {
  const { results, loading, error } = useCitySearch(query)
  const { cities } = useWeather()
  const color = useGlassLabelColor()
  const { accent } = useGlassTheme()
  // a pressed row darkens on light glass and lightens on dark glass
  const pressedBg = useGlassTone() === 'dark' ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.08)'
  if (query.trim().length < 2) return <GlassText style={s.hint}>Type a city name</GlassText>
  if (loading && !results.length) return <ActivityIndicator style={s.hint} color={color} />
  if (error) return <GlassText style={s.hint}>{error}</GlassText>
  if (!results.length) return <GlassText style={s.hint}>No cities found</GlassText>
  return (
    <View>
      {results.map((c) => {
        const saved = cities.some((x) => x.id === c.id)
        return (
          <Pressable
            key={c.id}
            onPress={() => onPick(c)}
            style={({ pressed }) => [s.row, pressed && { backgroundColor: pressedBg }]}
            accessibilityRole="button"
            accessibilityLabel={`${c.name}, ${c.region}${saved ? ', saved' : ''}`}
          >
            <Icon name="pin" size={18} color={color} />
            <View style={{ flex: 1 }}>
              <GlassText style={s.name} numberOfLines={1}>
                {c.name}
              </GlassText>
              <GlassText style={s.region} numberOfLines={1}>
                {c.region}
              </GlassText>
            </View>
            <GlassText style={[s.action, { color: accent }]}>{saved ? 'Show' : 'Add'}</GlassText>
          </Pressable>
        )
      })}
    </View>
  )
}

/**
 * How much of the window the keyboard covers, from its top edge (what the tab bar measures too):
 * on Android the reported height can leave out the navigation bar.
 */
function useKeyboardHeight() {
  const [h, setH] = useState(0)
  const { height } = useWindowDimensions()
  useEffect(() => {
    const ios = Platform.OS === 'ios'
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      setH(Math.max(e.endCoordinates.height, height - e.endCoordinates.screenY))
    )
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setH(0))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [height])
  return h
}

/** The tab bar: 64 tall, 10 above the keyboard (or the safe area), and a gap above it. */
const BAR = 64 + 10 + 16
/** The page header (title and ⋯) stays visible above the panel. */
const HEADER = 8 + 44 + 12

/**
 * Results for the tab bar's search, on a glass panel between the page's header and the bar (which
 * sits above the keyboard). The list scrolls when it's taller than that space.
 */
export function SearchPanel({
  query,
  onPick,
  onDismiss,
  backdropId,
}: {
  query: string
  onPick: (city: City) => void
  /** A tap on the dimmed page closes the search. */
  onDismiss: () => void
  backdropId: string
}) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const keyboard = useKeyboardHeight()
  const bottom = (keyboard > 0 ? keyboard : insets.bottom) + BAR
  const room = height - bottom - insets.top - HEADER
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}>
      {/* the page dims behind the results, down to the tab bar */}
      <Pressable
        style={[s.dim, { bottom: bottom - 16 }]}
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel="Close search"
      />
      <Glass backdropId={backdropId} adaptive radius={26} style={[s.panel, { marginBottom: bottom, maxHeight: Math.max(120, room) }]}>
        {/* "handled": the first tap on a result picks it, instead of only closing the keyboard */}
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.panelList}>
          <CityResults query={query} onPick={onPick} />
        </ScrollView>
      </Glass>
    </View>
  )
}

const AddCtx = createContext<() => void>(() => {})

/** Opens the "Add a city" sheet. Picking a city adds it, shows it and says so. */
export const useAddCity = () => useContext(AddCtx)

export function AddCityProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { addCity } = useWeather()
  const toast = useToast()
  const show = useCallback(() => setOpen(true), [])
  return (
    <AddCtx.Provider value={show}>
      {children}
      <AddCitySheet
        open={open}
        onOpenChange={setOpen}
        onAdded={(c) => {
          addCity(c)
          toast({ message: `Added ${c.name}` })
        }}
      />
    </AddCtx.Provider>
  )
}

/** "Add a city": a sheet with its own search field. */
function AddCitySheet({ open, onOpenChange, onAdded }: { open: boolean; onOpenChange: (o: boolean) => void; onAdded: (c: City) => void }) {
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  return (
    <GlassBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      detents={['large']}
      topInset={insets.top}
      bottomInset={insets.bottom}
      accessibilityLabel="Add a city"
    >
      <GlassText style={s.title}>Add a city</GlassText>
      <SearchInput value={query} onChangeText={setQuery} />
      <GlassBottomSheetScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.sheetList}>
        <CityResults
          query={query}
          onPick={(c) => {
            onAdded(c)
            setQuery('')
            onOpenChange(false)
          }}
        />
      </GlassBottomSheetScrollView>
    </GlassBottomSheet>
  )
}

function SearchInput({ value, onChangeText }: { value: string; onChangeText: (t: string) => void }) {
  const color = useGlassLabelColor()
  return (
    <View style={s.inputWrap}>
      <Icon name="pin" size={18} color={color} />
      <TextInput
        autoFocus
        value={value}
        onChangeText={onChangeText}
        placeholder="City name"
        placeholderTextColor={color === '#ffffff' ? 'rgba(255,255,255,0.5)' : 'rgba(60,60,67,0.5)'}
        style={[s.input, { color }]}
        returnKeyType="search"
        accessibilityLabel="City name"
      />
    </View>
  )
}

const s = StyleSheet.create({
  dim: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.35)' },
  panel: { marginHorizontal: 16, overflow: 'hidden' },
  panelList: { paddingVertical: 8, paddingHorizontal: 6 },
  hint: { ...type.subhead, fontWeight: '400', padding: space.card, textAlign: 'center', opacity: 0.7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, minHeight: 60, paddingVertical: 8, borderRadius: 16 },
  name: { ...type.headline },
  region: { ...type.footnote, fontWeight: '400', opacity: 0.7 },
  action: { ...type.subhead, fontWeight: '700' },
  title: { ...type.title, paddingHorizontal: 20, paddingBottom: 12 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(127,127,127,0.16)',
  },
  input: { flex: 1, fontSize: 17, paddingVertical: 0 },
  sheetList: { paddingHorizontal: 8, paddingTop: 8, paddingBottom: 24 },
})
