import Svg, { Circle, Path } from 'react-native-svg'
import type { Kind } from '../weather/conditions'

/** Line icons on a 24 × 24 grid, drawn with the current colour. */
const PATHS = {
  today:
    'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  cities: 'M4 21V9l6-4v16M10 21V3l10 5v13M3 21h18M14 11h2M14 15h2',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  share: 'M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  top: 'M12 19V5M6 11l6-6 6 6',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  thermometer: 'M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z',
  sunrise: 'M12 3v5M8 6l4-3 4 3M4 18h16M7 18a5 5 0 0 1 10 0M2 22h20',
  uv: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3',
  gauge: 'M12 14l4-4M4 18a9 9 0 1 1 16 0',
  check: 'M5 12l5 5 9-10',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  chevron: 'M9 5l7 7-7 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
} as const

export type IconName = keyof typeof PATHS

export function Icon({
  name,
  size = 22,
  color = '#1c1c1e',
  strokeWidth = 2,
}: {
  name: IconName
  size?: number
  color?: string
  strokeWidth?: number
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

/* ---- weather icons: drawn in colour, like a weather app's ---- */

const SUN = '#FFC53D'
const MOON = '#F4F1DE'
const CLOUD = '#F2F5F8'
const CLOUD_DARK = '#B8C2CC'
const RAIN = '#5AC8FA'
const BOLT = '#FFD60A'

const cloudPath = 'M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.2 9.2 4.4 4.4 0 0 0 7 18z'

export function WeatherIcon({ kind, isDay = true, size = 28 }: { kind: Kind; isDay?: boolean; size?: number }) {
  const body = (() => {
    switch (kind) {
      case 'clear':
        return isDay ? (
          <>
            <Circle cx={12} cy={12} r={4.6} fill={SUN} />
            <Path
              d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"
              stroke={SUN}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          </>
        ) : (
          <Path d="M15.5 3.5a8 8 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z" fill={MOON} />
        )
      case 'partly':
        return (
          <>
            {isDay ? <Circle cx={15} cy={8} r={4} fill={SUN} /> : <Path d="M17 3a5 5 0 1 0 4 7.6A4.5 4.5 0 0 1 17 3z" fill={MOON} />}
            <Path d={cloudPath} fill={CLOUD} transform="translate(-2 1)" />
          </>
        )
      case 'cloudy':
        return (
          <>
            <Path d={cloudPath} fill={CLOUD_DARK} transform="translate(3 -3) scale(0.8)" />
            <Path d={cloudPath} fill={CLOUD} />
          </>
        )
      case 'fog':
        return (
          <>
            <Path d={cloudPath} fill={CLOUD} transform="translate(0 -3)" />
            <Path d="M4 18.5h16M6 21.5h12" stroke={CLOUD_DARK} strokeWidth={1.8} strokeLinecap="round" />
          </>
        )
      case 'drizzle':
      case 'rain':
        return (
          <>
            <Path d={cloudPath} fill={CLOUD} transform="translate(0 -4)" />
            <Path
              d={kind === 'rain' ? 'M8 17l-1.5 4M12 17l-1.5 4M16 17l-1.5 4' : 'M9 17.5l-.8 2M14 17.5l-.8 2'}
              stroke={RAIN}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          </>
        )
      case 'snow':
        return (
          <>
            <Path d={cloudPath} fill={CLOUD} transform="translate(0 -4)" />
            <Circle cx={8} cy={19} r={1.2} fill="#fff" />
            <Circle cx={12} cy={21} r={1.2} fill="#fff" />
            <Circle cx={16} cy={19} r={1.2} fill="#fff" />
          </>
        )
      case 'storm':
        return (
          <>
            <Path d={cloudPath} fill={CLOUD_DARK} transform="translate(0 -4)" />
            <Path d="M13 13l-3 5h3l-2 4.5" stroke={BOLT} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )
    }
  })()
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  )
}
