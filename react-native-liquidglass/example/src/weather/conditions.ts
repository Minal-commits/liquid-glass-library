/* WMO weather codes (as Open-Meteo returns them) → a label, an icon and a sky. */

export type Kind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm'

export function kindOf(code: number): Kind {
  if (code === 0) return 'clear'
  if (code <= 2) return 'partly'
  if (code === 3) return 'cloudy'
  if (code === 45 || code === 48) return 'fog'
  if (code >= 51 && code <= 57) return 'drizzle'
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if (code >= 95) return 'storm'
  return 'cloudy'
}

const LABELS: Record<number, string> = {
  0: 'Clear',
  1: 'Mostly clear',
  2: 'Partly cloudy',
  3: 'Cloudy',
  45: 'Fog',
  48: 'Freezing fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Heavy drizzle',
  56: 'Freezing drizzle',
  57: 'Freezing drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Freezing rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Showers',
  81: 'Showers',
  82: 'Violent showers',
  85: 'Snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm, hail',
  99: 'Thunderstorm, hail',
}

export const labelOf = (code: number) => LABELS[code] ?? 'Cloudy'

/** The sky behind the page: a gradient, top to bottom, and the accent colour that suits it. */
export type Sky = { top: string; bottom: string; accent: string; dark: boolean }

export function skyOf(code: number, isDay: boolean): Sky {
  const kind = kindOf(code)
  if (!isDay) {
    if (kind === 'clear' || kind === 'partly') return { top: '#0B1026', bottom: '#2B3A67', accent: '#7D9BFF', dark: true }
    if (kind === 'storm') return { top: '#0D0D14', bottom: '#2A2340', accent: '#FFB340', dark: true }
    return { top: '#151A24', bottom: '#3A4352', accent: '#8FB5FF', dark: true }
  }
  switch (kind) {
    case 'clear':
      return { top: '#2E86DE', bottom: '#9ED0FF', accent: '#0A84FF', dark: false }
    case 'partly':
      return { top: '#4A90D9', bottom: '#C9E2F7', accent: '#0A84FF', dark: false }
    case 'cloudy':
    case 'fog':
      return { top: '#7A8A99', bottom: '#C9D2DA', accent: '#5E7C99', dark: false }
    case 'drizzle':
    case 'rain':
      return { top: '#3E5368', bottom: '#8DA3B6', accent: '#64D2FF', dark: true }
    case 'snow':
      return { top: '#A9C1D9', bottom: '#EEF3F8', accent: '#5AC8FA', dark: false }
    case 'storm':
      return { top: '#2C2F3A', bottom: '#5B5F6E', accent: '#FF9F0A', dark: true }
  }
}

/** Something worth warning about in a forecast (metric values). */
export type Alert = { title: string; detail: string }

export function alertsOf(f: {
  current: { wind: number }
  daily: { code: number; max: number; min: number; uv: number; windMax: number; precipitationSum: number }[]
}): Alert[] {
  const today = f.daily[0]
  if (!today) return []
  const out: Alert[] = []
  if (today.code >= 95) out.push({ title: 'Thunderstorms', detail: 'Storms are expected today. Stay indoors when you hear thunder.' })
  if (today.windMax >= 50 || f.current.wind >= 50)
    out.push({ title: 'Strong wind', detail: `Gusty wind up to ${Math.round(today.windMax)} km/h today.` })
  if (today.precipitationSum >= 20)
    out.push({ title: 'Heavy rain', detail: `${Math.round(today.precipitationSum)} mm of rain expected today.` })
  if (today.uv >= 8) out.push({ title: 'Very high UV', detail: `UV index ${Math.round(today.uv)}. Cover up and use sunscreen.` })
  if (today.max >= 35) out.push({ title: 'Heat', detail: 'Very hot today. Drink water and avoid the midday sun.' })
  if (today.min <= -10) out.push({ title: 'Extreme cold', detail: 'Very cold tonight. Watch for ice.' })
  return out
}
