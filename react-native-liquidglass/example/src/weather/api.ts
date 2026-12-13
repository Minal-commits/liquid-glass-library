/*
  Live data from Open-Meteo (open-meteo.com), no API key: city search and forecasts.
  Values are fetched in metric units; the app converts them for display.
*/

export type City = {
  id: number
  name: string
  /** Region and country, e.g. "Bagmati, Nepal". */
  region: string
  latitude: number
  longitude: number
}

export type Forecast = {
  fetchedAt: number
  timezone: string
  current: {
    time: string
    temperature: number
    feelsLike: number
    humidity: number
    code: number
    isDay: boolean
    wind: number
    windDirection: number
    precipitation: number
    pressure: number
  }
  /** The next 24 hours, starting with the current hour. */
  hourly: { time: string; temperature: number; code: number; isDay: boolean; precipitationChance: number }[]
  /** The next two hours in 15-minute steps (mm). */
  nowcast: { time: string; precipitation: number }[]
  daily: {
    date: string
    code: number
    max: number
    min: number
    precipitationChance: number
    precipitationSum: number
    sunrise: string
    sunset: string
    uv: number
    windMax: number
  }[]
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Request failed (${res.status})`)
  return (await res.json()) as T
}

/** Cities matching a name. */
export async function searchCities(query: string, signal?: AbortSignal): Promise<City[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=en&format=json`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Search failed (${res.status})`)
  const data = (await res.json()) as {
    results?: { id: number; name: string; latitude: number; longitude: number; admin1?: string; country?: string }[]
  }
  return (data.results ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    region: [r.admin1, r.country].filter(Boolean).join(', '),
    latitude: r.latitude,
    longitude: r.longitude,
  }))
}

type ForecastResponse = {
  timezone: string
  current: {
    time: string
    temperature_2m: number
    apparent_temperature: number
    relative_humidity_2m: number
    weather_code: number
    is_day: number
    wind_speed_10m: number
    wind_direction_10m: number
    precipitation: number
    surface_pressure: number
  }
  hourly: { time: string[]; temperature_2m: number[]; weather_code: number[]; is_day: number[]; precipitation_probability: number[] }
  minutely_15: { time: string[]; precipitation: number[] }
  daily: {
    time: string[]
    weather_code: number[]
    temperature_2m_max: number[]
    temperature_2m_min: number[]
    precipitation_probability_max: number[]
    precipitation_sum: number[]
    sunrise: string[]
    sunset: string[]
    uv_index_max: number[]
    wind_speed_10m_max: number[]
  }
}

/** Current conditions, the next 24 hours, the next 2 hours of rain and 10 days. */
export async function fetchForecast(city: City): Promise<Forecast> {
  const params = [
    `latitude=${city.latitude}`,
    `longitude=${city.longitude}`,
    'current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,precipitation,surface_pressure',
    'hourly=temperature_2m,weather_code,is_day,precipitation_probability',
    'minutely_15=precipitation',
    'daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max',
    'timezone=auto',
    'forecast_days=10',
    'forecast_minutely_15=8',
  ].join('&')
  const d = await getJson<ForecastResponse>(`https://api.open-meteo.com/v1/forecast?${params}`)

  // the hourly list starts at midnight: begin at the current hour
  const nowHour = d.current.time.slice(0, 13)
  const start = Math.max(
    0,
    d.hourly.time.findIndex((t) => t.slice(0, 13) === nowHour)
  )

  return {
    fetchedAt: Date.now(),
    timezone: d.timezone,
    current: {
      time: d.current.time,
      temperature: d.current.temperature_2m,
      feelsLike: d.current.apparent_temperature,
      humidity: d.current.relative_humidity_2m,
      code: d.current.weather_code,
      isDay: d.current.is_day === 1,
      wind: d.current.wind_speed_10m,
      windDirection: d.current.wind_direction_10m,
      precipitation: d.current.precipitation,
      pressure: d.current.surface_pressure,
    },
    hourly: d.hourly.time.slice(start, start + 24).map((time, i) => ({
      time,
      temperature: d.hourly.temperature_2m[start + i] ?? 0,
      code: d.hourly.weather_code[start + i] ?? 0,
      isDay: d.hourly.is_day[start + i] === 1,
      precipitationChance: d.hourly.precipitation_probability[start + i] ?? 0,
    })),
    nowcast: (d.minutely_15?.time ?? []).map((time, i) => ({ time, precipitation: d.minutely_15.precipitation[i] ?? 0 })),
    daily: d.daily.time.map((date, i) => ({
      date,
      code: d.daily.weather_code[i] ?? 0,
      max: d.daily.temperature_2m_max[i] ?? 0,
      min: d.daily.temperature_2m_min[i] ?? 0,
      precipitationChance: d.daily.precipitation_probability_max[i] ?? 0,
      precipitationSum: d.daily.precipitation_sum[i] ?? 0,
      sunrise: d.daily.sunrise[i] ?? '',
      sunset: d.daily.sunset[i] ?? '',
      uv: d.daily.uv_index_max[i] ?? 0,
      windMax: d.daily.wind_speed_10m_max[i] ?? 0,
    })),
  }
}
