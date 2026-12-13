import type { City } from './api'

/*
  Saved on the device with AsyncStorage (React Native's localStorage): the cities, which one is
  showing and the settings. Forecasts aren't saved; they're fetched fresh on launch.

  AsyncStorage is native code, so it's there only after the app is rebuilt with it. Until then
  (an older dev build) it's loaded lazily and nothing is saved, instead of the app crashing.
*/

const KEY = 'liquid-weather/v1'

export type Saved<S> = { cities: City[]; selectedId: number | null; settings: Partial<S> }

type Storage = { getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void> }

let storage: Storage | null | undefined
function getStorage(): Storage | null {
  if (storage === undefined) {
    try {
      storage = require('@react-native-async-storage/async-storage').default as Storage
    } catch {
      console.warn('AsyncStorage is not in this build: rebuild the app to save cities.')
      storage = null
    }
  }
  return storage
}

/** What was saved last time, or null (first launch, or nothing readable). */
export async function load<S>(): Promise<Saved<S> | null> {
  try {
    const raw = await getStorage()?.getItem(KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<Saved<S>>
    if (!Array.isArray(v.cities)) return null
    return { cities: v.cities, selectedId: v.selectedId ?? null, settings: v.settings ?? {} }
  } catch {
    return null
  }
}

/** Save now. Failures are ignored: the app keeps working from memory. */
export function save<S>(value: Saved<S>) {
  getStorage()
    ?.setItem(KEY, JSON.stringify(value))
    .catch(() => {})
}
