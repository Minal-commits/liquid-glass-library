import { StyleSheet, View } from 'react-native'
import Svg, { Circle, Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { kindOf, skyOf } from '../weather/conditions'

/**
 * The sky for a weather code: a gradient, a sun or moon glow and soft clouds. It's what the glass
 * bends, so it's drawn with detail (edges and highlights) for the lens to show.
 */
export function Sky({ code, isDay }: { code: number; isDay: boolean }) {
  const sky = skyOf(code, isDay)
  const kind = kindOf(code)
  const cloudy = kind !== 'clear'
  const heavy = kind === 'cloudy' || kind === 'rain' || kind === 'storm' || kind === 'fog' || kind === 'drizzle'
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky.top} />
            <Stop offset="1" stopColor={sky.bottom} />
          </LinearGradient>
          <RadialGradient id="glow" cx="0.78" cy="0.12" r="0.5">
            <Stop offset="0" stopColor={isDay ? '#FFF6D5' : '#DDE6FF'} stopOpacity={isDay ? 0.9 : 0.35} />
            <Stop offset="1" stopColor={isDay ? '#FFF6D5' : '#DDE6FF'} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#sky)" />
        {!heavy && <Rect x="0" y="0" width="100%" height="100%" fill="url(#glow)" />}
        {!heavy && <Circle cx="78%" cy="12%" r={isDay ? 34 : 22} fill={isDay ? '#FFE27A' : '#F4F1DE'} opacity={isDay ? 0.95 : 0.85} />}
        {!isDay &&
          STARS.map(([x, y, r], i) => (
            <Circle key={i} cx={`${x}%`} cy={`${y}%`} r={r} fill="#fff" opacity={kind === 'clear' ? 0.8 : 0.25} />
          ))}
        {cloudy &&
          CLOUDS.slice(0, heavy ? CLOUDS.length : 3).map(([x, y, rx, ry], i) => (
            <Ellipse
              key={i}
              cx={`${x}%`}
              cy={`${y}%`}
              rx={rx}
              ry={ry}
              fill={sky.dark ? '#C7D0DA' : '#FFFFFF'}
              opacity={sky.dark ? 0.16 : 0.5}
            />
          ))}
      </Svg>
    </View>
  )
}

const STARS: [number, number, number][] = [
  [8, 6, 1.2],
  [22, 14, 0.8],
  [35, 4, 1],
  [48, 18, 0.7],
  [62, 8, 1.1],
  [90, 22, 0.9],
  [14, 28, 0.7],
  [70, 30, 0.8],
  [40, 34, 1],
  [85, 40, 0.7],
  [5, 45, 0.9],
  [55, 48, 0.6],
  [28, 52, 0.8],
]

const CLOUDS: [number, number, number, number][] = [
  [20, 10, 110, 34],
  [70, 22, 140, 40],
  [35, 34, 120, 30],
  [85, 46, 100, 28],
  [10, 58, 130, 36],
  [55, 66, 150, 40],
  [30, 82, 140, 38],
]
