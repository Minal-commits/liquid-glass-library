import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GlassBottomSheet, GlassBottomSheetScrollView, GlassText, useGlassLabelColor } from '@minalranjit/react-native-liquidglass'
import { Icon, WeatherIcon, type IconName } from '../ui/Icons'
import { Chance } from '../ui/Chance'
import { RangeBar } from '../ui/RangeBar'
import { Hairline } from '../ui/Section'
import { secondary, space, type } from '../ui/theme'
import type { City, Forecast } from '../weather/api'
import { kindOf, labelOf } from '../weather/conditions'
import { clock, day, rain, speed, temp, type Units } from '../weather/format'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The day it opens on (0 = today). */
  day: number
  city: City
  forecast: Forecast
  units: Units
}

/**
 * One day in detail, opened from a row of the 10-day card: the day's summary and facts on top,
 * the ten days below to move between them. Half height first; drag up for the whole list.
 */
export function ForecastSheet({ open, onOpenChange, day: startDay, city, forecast, units }: Props) {
  const insets = useSafeAreaInsets()
  const [picked, setPicked] = useState(startDay)
  useEffect(() => {
    if (open) setPicked(startDay)
  }, [open, startDay])
  const days = forecast.daily
  const d = days[Math.min(picked, days.length - 1)]
  const lo = Math.min(...days.map((x) => x.min))
  const hi = Math.max(...days.map((x) => x.max))

  return (
    <GlassBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      detents={['medium', 'large']}
      topInset={insets.top}
      bottomInset={insets.bottom}
      accessibilityLabel={`Forecast for ${city.name}`}
    >
      <GlassBottomSheetScrollView contentContainerStyle={s.content}>
        {d && <DayDetail d={d} index={picked} city={city.name} units={units} />}

        <GlassText style={s.sectionLabel}>10-day forecast</GlassText>
        <View style={s.group}>
          {days.map((x, i) => (
            <View key={x.date}>
              {i > 0 && <Hairline inset={space.card} />}
              <Pressable
                onPress={() => setPicked(i)}
                accessibilityRole="button"
                accessibilityState={{ selected: i === picked }}
                accessibilityLabel={`${day(x.date, i)}, ${labelOf(x.code)}, low ${temp(x.min, units)}, high ${temp(x.max, units)}`}
                style={({ pressed }) => [s.row, (pressed || i === picked) && s.rowPicked]}
              >
                <GlassText style={s.day}>{day(x.date, i)}</GlassText>
                <View style={s.icon}>
                  <WeatherIcon kind={kindOf(x.code)} size={24} />
                  {x.precipitationChance >= 20 && <Chance value={x.precipitationChance} />}
                </View>
                <GlassText style={[s.min, secondary]}>{temp(x.min, units)}</GlassText>
                <RangeBar lo={lo} hi={hi} min={x.min} max={x.max} now={i === 0 ? forecast.current.temperature : undefined} />
                <GlassText style={s.max}>{temp(x.max, units)}</GlassText>
              </Pressable>
            </View>
          ))}
        </View>
      </GlassBottomSheetScrollView>
    </GlassBottomSheet>
  )
}

function DayDetail({ d, index, city, units }: { d: Forecast['daily'][number]; index: number; city: string; units: Units }) {
  const facts: { icon: IconName; label: string; value: string }[] = [
    { icon: 'drop', label: 'Rain', value: `${d.precipitationChance}%, ${rain(d.precipitationSum, units)}` },
    { icon: 'wind', label: 'Wind', value: speed(d.windMax, units) },
    { icon: 'uv', label: 'UV index', value: String(Math.round(d.uv)) },
    { icon: 'sunrise', label: 'Daylight', value: `${clock(d.sunrise, units)} – ${clock(d.sunset, units)}` },
  ]
  return (
    <View style={s.detail}>
      <View style={s.detailTop}>
        <WeatherIcon kind={kindOf(d.code)} size={52} />
        <View style={{ flex: 1 }}>
          <GlassText style={[s.caption, secondary]}>{city}</GlassText>
          <GlassText style={s.detailDay}>{index === 0 ? 'Today' : day(d.date, index)}</GlassText>
          <GlassText style={s.detailCond}>{labelOf(d.code)}</GlassText>
        </View>
        <View style={s.detailTemps}>
          <GlassText style={s.detailMax}>{temp(d.max, units)}</GlassText>
          <GlassText style={[s.detailMin, secondary]}>{temp(d.min, units)}</GlassText>
        </View>
      </View>
      <View style={s.facts}>
        {facts.map((f) => (
          <Fact key={f.label} {...f} />
        ))}
      </View>
    </View>
  )
}

function Fact({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const color = useGlassLabelColor()
  return (
    <View style={s.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={s.factHead}>
        <View style={{ opacity: 0.6 }}>
          <Icon name={icon} size={13} color={color} strokeWidth={2.4} />
        </View>
        <GlassText style={s.factLabel}>{label}</GlassText>
      </View>
      <GlassText style={s.factValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {value}
      </GlassText>
    </View>
  )
}

const s = StyleSheet.create({
  content: { paddingHorizontal: space.edge, paddingBottom: 32, gap: 8 },
  detail: { gap: 16, paddingBottom: 16 },
  detailTop: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 4 },
  caption: { ...type.footnote },
  detailDay: { ...type.title },
  detailCond: { ...type.subhead, marginTop: 2 },
  detailTemps: { alignItems: 'flex-end' },
  detailMax: { fontSize: 34, lineHeight: 40, fontWeight: '300', letterSpacing: -0.7 },
  detailMin: { ...type.title3, fontWeight: '400' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fact: {
    flexBasis: '45%',
    flexGrow: 1,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(127,127,127,0.14)',
    gap: 4,
  },
  factHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  factLabel: { ...type.label, opacity: 0.6 },
  factValue: { ...type.headline },
  sectionLabel: { ...type.label, opacity: 0.6, paddingHorizontal: 4, marginTop: 4 },
  group: { borderRadius: 14, backgroundColor: 'rgba(127,127,127,0.14)', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', height: space.row + 4, paddingHorizontal: space.card, gap: 10 },
  rowPicked: { backgroundColor: 'rgba(127,127,127,0.2)' },
  day: { ...type.headline, width: 60 },
  icon: { width: 34, alignItems: 'center' },
  min: { ...type.headline, fontWeight: '500', width: 40, textAlign: 'right', fontVariant: ['tabular-nums'] },
  max: { ...type.headline, width: 40, fontVariant: ['tabular-nums'] },
})
