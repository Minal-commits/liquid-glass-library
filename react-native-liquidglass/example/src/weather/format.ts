/* Units and times for display. Data is metric; these convert when the user picks °F / mph. */

export type Units = { fahrenheit: boolean; hour24: boolean }

export const temp = (c: number, u: Units) => `${Math.round(u.fahrenheit ? c * 1.8 + 32 : c)}°`

export const speed = (kmh: number, u: Units) => (u.fahrenheit ? `${Math.round(kmh * 0.621)} mph` : `${Math.round(kmh)} km/h`)

export const rain = (mm: number, u: Units) => (u.fahrenheit ? `${(mm / 25.4).toFixed(2)} in` : `${mm.toFixed(1)} mm`)

/** "14:00" or "2 PM", from an ISO local time ("2026-12-13T14:00"). */
export function hour(iso: string, u: Units) {
  const h = Number(iso.slice(11, 13))
  if (u.hour24) return `${String(h).padStart(2, '0')}:00`
  return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`
}

/** "14:05" or "2:05 PM". */
export function clock(iso: string, u: Units) {
  const h = Number(iso.slice(11, 13))
  const m = iso.slice(14, 16)
  if (u.hour24) return `${String(h).padStart(2, '0')}:${m}`
  return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** "Today", "Tue" … from "2026-12-15". */
export function day(date: string, index: number) {
  if (index === 0) return 'Today'
  const [y, m, d] = date.split('-').map(Number)
  return DAYS[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()]!
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
export const compass = (deg: number) => COMPASS[Math.round(deg / 45) % 8]!

export function ago(ms: number) {
  const s = Math.round((Date.now() - ms) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  return `${Math.round(s / 3600)} h ago`
}
