import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { useGlassLabelColor } from '@minalranjit/react-native-liquidglass'

/** Cool to warm, for the part of the week's range a day covers (°C). */
function colorAt(t: number) {
  if (t <= 0) return '#64D2FF'
  if (t <= 10) return '#5AC8FA'
  if (t <= 18) return '#A4E36B'
  if (t <= 25) return '#FFD60A'
  if (t <= 32) return '#FF9F0A'
  return '#FF453A'
}

/**
 * A day's low to high on the week's scale, like iOS Weather: the bar runs from the coolest to the
 * warmest colour of that day, and today has a dot for now.
 */
export function RangeBar({ lo, hi, min, max, now }: { lo: number; hi: number; min: number; max: number; now?: number }) {
  const label = useGlassLabelColor()
  const span = Math.max(1, hi - lo)
  const left = ((min - lo) / span) * 100
  const width = Math.max(6, ((max - min) / span) * 100)
  const id = `r${Math.round(min * 10)}_${Math.round(max * 10)}`
  return (
    <View style={[s.track, { backgroundColor: label === '#ffffff' ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.1)' }]}>
      <View style={[s.range, { left: `${left}%`, width: `${width}%` }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={colorAt(min)} />
              <Stop offset="1" stopColor={colorAt(max)} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" rx={2.5} fill={`url(#${id})`} />
        </Svg>
      </View>
      {now != null && <View style={[s.now, { left: `${((now - lo) / span) * 100}%` }]} />}
    </View>
  )
}

const s = StyleSheet.create({
  track: { flex: 1, height: 5, borderRadius: 2.5 },
  range: { position: 'absolute', top: 0, bottom: 0, borderRadius: 2.5, overflow: 'hidden' },
  now: {
    position: 'absolute',
    top: -2.5,
    width: 10,
    height: 10,
    marginLeft: -5,
    borderRadius: 5,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.35)',
  },
})
