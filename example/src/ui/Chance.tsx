import { StyleSheet, Text } from 'react-native'
import { useGlassLabelColor } from '@minalranjit/react-native-liquidglass'

/**
 * A chance of rain under a weather icon. It uses the card's label colour: a blue figure washes
 * out on glass over a bright sky, and the icon's raindrops already say "rain".
 */
export function Chance({ value }: { value: number }) {
  return <Text style={[s.chance, { color: useGlassLabelColor() }]}>{value}%</Text>
}

const s = StyleSheet.create({
  chance: { fontSize: 11, lineHeight: 13, fontWeight: '700', opacity: 0.85, fontVariant: ['tabular-nums'] },
})
