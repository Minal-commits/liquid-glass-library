import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { fetchForecast, type City, type Forecast } from './api'
import type { Units } from './format'
import { load as loadSaved, save } from './persist'

/*
  The app's state in one place: saved cities, which one is showing, their forecasts and the
  settings. Every screen reads it with useWeather(), so a change anywhere shows everywhere.
  It starts empty (the user adds their cities); cities, the selection and settings are saved on
  the device (persist.ts) and restored on launch.
*/

/** A forecast is refreshed when it's older than this. */
const STALE_MS = 15 * 60 * 1000

type Entry = { data?: Forecast; loading: boolean; error?: string }

export type Settings = Units & {
  /** Warn about storms, wind, heavy rain, UV, heat and cold. */
  alerts: boolean
  /** Use the system Liquid Glass on iOS 26+. */
  systemGlass: boolean
  /** The theme's accent follows the sky (blue when clear, amber in a storm …). */
  accentFromWeather: boolean
}

type Store = {
  cities: City[]
  /** The city showing on Today; null until the user adds one. */
  selected: City | null
  forecasts: Record<number, Entry>
  settings: Settings
  select: (id: number) => void
  /** Add a city (or show it, if it's saved already). */
  addCity: (city: City) => void
  /** Remove a city. Returns a function that puts it back. */
  removeCity: (id: number) => () => void
  moveToTop: (id: number) => void
  sortCities: (by: 'name' | 'temperature') => void
  refresh: (id?: number) => Promise<void>
  setSettings: (patch: Partial<Settings>) => void
}

const Ctx = createContext<Store | null>(null)

export function WeatherProvider({ children }: { children: ReactNode }) {
  const [cities, setCities] = useState<City[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [forecasts, setForecasts] = useState<Record<number, Entry>>({})
  const [settings, setSettingsState] = useState<Settings>({
    fahrenheit: false,
    hour24: false,
    alerts: true,
    systemGlass: true,
    accentFromWeather: true,
  })
  // restore what was saved, then save every change (not before: that would overwrite it with empty)
  const [restored, setRestored] = useState(false)
  useEffect(() => {
    loadSaved<Settings>().then((saved) => {
      if (saved) {
        setCities(saved.cities)
        setSelectedId(saved.selectedId)
        setSettingsState((s) => ({ ...s, ...saved.settings }))
      }
      setRestored(true)
    })
  }, [])
  useEffect(() => {
    if (restored) save<Settings>({ cities, selectedId, settings })
  }, [restored, cities, selectedId, settings])

  const latest = useRef(forecasts)
  latest.current = forecasts

  const load = useCallback(async (city: City) => {
    setForecasts((f) => ({ ...f, [city.id]: { ...f[city.id], loading: true, error: undefined } }))
    try {
      const data = await fetchForecast(city)
      setForecasts((f) => ({ ...f, [city.id]: { data, loading: false } }))
    } catch (e) {
      const error = e instanceof Error ? e.message : 'Could not load the forecast'
      setForecasts((f) => ({ ...f, [city.id]: { ...f[city.id], loading: false, error } }))
    }
  }, [])

  // fetch what's missing or stale
  useEffect(() => {
    for (const c of cities) {
      const e = latest.current[c.id]
      if (!e || (!e.loading && (!e.data || Date.now() - e.data.fetchedAt > STALE_MS) && !e.error)) load(c)
    }
  }, [cities, load])

  const selected = cities.find((c) => c.id === selectedId) ?? cities[0] ?? null

  const store = useMemo<Store>(
    () => ({
      cities,
      selected,
      forecasts,
      settings,
      select: setSelectedId,
      addCity: (city) => {
        setCities((cs) => (cs.some((c) => c.id === city.id) ? cs : [...cs, city]))
        setSelectedId(city.id)
      },
      removeCity: (id) => {
        const index = cities.findIndex((c) => c.id === id)
        const city = cities[index]
        setCities((cs) => cs.filter((c) => c.id !== id))
        if (id === selected?.id) setSelectedId(cities.find((c) => c.id !== id)?.id ?? null)
        const wasSelected = id === selected?.id
        return () => {
          if (!city) return
          setCities((cs) => (cs.some((c) => c.id === id) ? cs : [...cs.slice(0, index), city, ...cs.slice(index)]))
          if (wasSelected) setSelectedId(id)
        }
      },
      moveToTop: (id) => setCities((cs) => [...cs.filter((c) => c.id === id), ...cs.filter((c) => c.id !== id)]),
      sortCities: (by) =>
        setCities((cs) =>
          [...cs].sort((a, b) =>
            by === 'name'
              ? a.name.localeCompare(b.name)
              : (forecasts[b.id]?.data?.current.temperature ?? -999) - (forecasts[a.id]?.data?.current.temperature ?? -999)
          )
        ),
      refresh: async (id) => {
        const targets = id == null ? cities : cities.filter((c) => c.id === id)
        await Promise.all(targets.map(load))
      },
      setSettings: (patch) => setSettingsState((s) => ({ ...s, ...patch })),
    }),
    [cities, selected, selectedId, forecasts, settings, load]
  )

  // nothing until the saved cities are back, so the first screen isn't "Add your first city" for a moment
  if (!restored) return null
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useWeather() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useWeather must be used inside <WeatherProvider>')
  return s
}

/** The forecast entry for a city (empty while it loads, or with no city). */
export const useForecast = (id: number | undefined): Entry => {
  const { forecasts } = useWeather()
  return id == null ? { loading: false } : (forecasts[id] ?? { loading: true })
}
