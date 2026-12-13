import { useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { GlassButton, GlassCard, GlassMenu, GlassText, useGlassLabelColor } from '@minalranjit/react-native-liquidglass'
import { useAddCity } from '../CitySearch'
import { ForecastSheet } from '../sheets/ForecastSheet'
import { useSettingsSheet } from '../sheets/SettingsSheet'
import { Icon, WeatherIcon, type IconName } from '../ui/Icons'
import { BUTTON, Page } from '../ui/Page'
import { Chance } from '../ui/Chance'
import { RangeBar } from '../ui/RangeBar'
import { Hairline, Section } from '../ui/Section'
import { secondary, space, type } from '../ui/theme'
import { useToast } from '../ui/Toast'
import type { City, Forecast } from '../weather/api'
import { alertsOf, kindOf, labelOf, skyOf } from '../weather/conditions'
import { ago, clock, compass, day, hour, rain, speed, temp, type Units } from '../weather/format'
import { useForecast, useWeather } from '../weather/store'

/*
  Today, in the order people look: where and how warm it is now, anything to worry about, the
  next hours, the coming days, then the details. One card style throughout (Section).
*/

export function TodayScreen() {
  const { selected } = useWeather()
  return selected ? <CityToday city={selected} /> : <NoCities />
}

/** First launch: nothing saved yet, so ask for a city. */
function NoCities() {
  const addCity = useAddCity()
  return (
    <Page route="Today" title="Weather" sky={{ code: 1, isDay: true }}>
      <GlassCard adaptive padding={24} style={s.empty}>
        <EmptyIcon />
        <GlassText style={s.emptyTitle}>Add your first city</GlassText>
        <GlassText style={s.emptyText}>Search for any city to see its forecast. You can also use Search in the tab bar.</GlassText>
        <GlassButton title="Add a city" variant="prominent" block icon={<Icon name="plus" size={18} color="#fff" />} onPress={addCity} />
      </GlassCard>
    </Page>
  )
}

function EmptyIcon() {
  return (
    <View style={s.emptyIcon}>
      <Icon name="pin" size={28} color={useGlassLabelColor()} />
    </View>
  )
}

function CityToday({ city }: { city: City }) {
  const { settings, setSettings, refresh } = useWeather()
  const entry = useForecast(city.id)
  const toast = useToast()
  const openSettings = useSettingsSheet()
  const [sheetDay, setSheetDay] = useState<number | null>(null)
  const f = entry.data
  const sky = f ? { code: f.current.code, isDay: f.current.isDay } : { code: 2, isDay: true }
  const ink = skyOf(sky.code, sky.isDay).dark ? '#fff' : '#0b1b2b'

  const share = () => {
    if (!f) return
    const today = f.daily[0]
    Share.share({
      message: `${city.name}: ${temp(f.current.temperature, settings)} and ${labelOf(f.current.code).toLowerCase()}.${
        today ? ` Today ${temp(today.max, settings)} / ${temp(today.min, settings)}.` : ''
      }`,
    })
  }

  // the common things first; units live here too because people switch them while looking
  const menu = (
    <GlassMenu
      adaptive
      label="Forecast options"
      tint="#8E8E93"
      tintAmount={0.22}
      button={BUTTON}
      width={240}
      checks
      trigger={<MoreGlyph />}
      items={[
        {
          label: 'Refresh',
          icon: menuIcon('refresh'),
          onPress: () => refresh(city.id).then(() => toast({ message: `${city.name} updated` })),
        },
        { label: 'Share', icon: menuIcon('share'), disabled: !f, onPress: share },
        { label: 'Fahrenheit', checked: settings.fahrenheit, onPress: () => setSettings({ fahrenheit: !settings.fahrenheit }) },
        { label: '24-hour time', checked: settings.hour24, onPress: () => setSettings({ hour24: !settings.hour24 }) },
        { label: 'Settings', icon: menuIcon('gear'), onPress: openSettings },
      ]}
    />
  )

  return (
    <Page
      route="Today"
      sky={sky}
      headerRight={menu}
      compactTitle={f ? `${city.name}  ${temp(f.current.temperature, settings)}` : city.name}
      onRefresh={() => refresh(city.id)}
    >
      {/* now: centred, the biggest thing on the screen */}
      <View
        style={s.hero}
        accessible
        accessibilityRole="header"
        accessibilityLabel={f ? `${city.name}, ${temp(f.current.temperature, settings)}, ${labelOf(f.current.code)}` : city.name}
      >
        <Text style={[s.city, { color: ink }]} numberOfLines={1}>
          {city.name}
        </Text>
        {f ? (
          <>
            <Text style={[s.temp, { color: ink }]}>{temp(f.current.temperature, settings)}</Text>
            <Text style={[s.condition, { color: ink }]}>{labelOf(f.current.code)}</Text>
            {f.daily[0] && (
              <Text style={[s.range, { color: ink }]}>
                H:{temp(f.daily[0].max, settings)} L:{temp(f.daily[0].min, settings)}
              </Text>
            )}
          </>
        ) : (
          <Text style={[s.region, { color: ink }]}>{city.region}</Text>
        )}
      </View>

      {!f ? (
        <GlassCard adaptive padding={24} style={s.state}>
          {entry.error ? (
            <>
              <GlassText style={s.stateText}>
                Couldn't load the forecast.{'\n'}
                {entry.error}
              </GlassText>
              <GlassButton title="Try again" variant="prominent" onPress={() => refresh(city.id)} />
            </>
          ) : (
            <>
              <ActivityIndicator color={ink} />
              <GlassText style={s.stateText}>Loading {city.name}…</GlassText>
            </>
          )}
        </GlassCard>
      ) : (
        <Loaded f={f} units={settings} alertsOn={settings.alerts} onDay={setSheetDay} />
      )}

      {f && (
        <Text
          style={[s.updated, { color: ink }]}
          onPress={() => refresh(city.id)}
          accessibilityRole="button"
          accessibilityHint="Refreshes the forecast"
        >
          Updated {ago(f.fetchedAt)}
        </Text>
      )}

      {f && (
        <ForecastSheet
          open={sheetDay != null}
          onOpenChange={(o) => !o && setSheetDay(null)}
          day={sheetDay ?? 0}
          city={city}
          forecast={f}
          units={settings}
        />
      )}
    </Page>
  )
}

function Loaded({ f, units, alertsOn, onDay }: { f: Forecast; units: Units; alertsOn: boolean; onDay: (i: number) => void }) {
  const today = f.daily[0]
  const alerts = alertsOn ? alertsOf(f) : []
  const rainSoon = f.nowcast.reduce((sum, n) => sum + n.precipitation, 0)
  // the next six hours' highest chance of rain, for when the 2-hour nowcast is dry
  const later = f.hourly
    .slice(0, 6)
    .reduce((m, h) => (h.precipitationChance > m.chance ? { chance: h.precipitationChance, time: h.time } : m), { chance: 0, time: '' })
  const summary =
    rainSoon > 0.1
      ? `Rain in the next 2 hours: ${rain(rainSoon, units)}.`
      : later.chance >= 40
        ? later.time === f.hourly[0]?.time
          ? `${later.chance}% chance of rain this hour.`
          : `${later.chance}% chance of rain around ${hour(later.time, units)}.`
        : 'No rain expected in the next few hours.'
  const lo = Math.min(...f.daily.map((d) => d.min))
  const hi = Math.max(...f.daily.map((d) => d.max))

  return (
    <>
      {/* warnings first: they're why someone opens a weather app in a hurry */}
      {alerts.map((a) => (
        <Section
          key={a.title}
          label="Weather alert"
          icon="alert"
          tint="#FF9F0A"
          tintAmount={0.32}
          tone="dark"
          accessibilityLabel={`Alert: ${a.title}. ${a.detail}`}
        >
          <GlassText style={s.alertTitle}>{a.title}</GlassText>
          <GlassText style={s.alertText}>{a.detail}</GlassText>
        </Section>
      ))}

      {/* the next 24 hours, with a one-line summary on top like iOS */}
      <Section label="Hourly forecast" icon="clock">
        <GlassText style={s.summary}>{summary}</GlassText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hours} style={s.bleed}>
          {f.hourly.map((h, i) => (
            <View
              key={h.time}
              style={s.hour}
              accessible
              accessibilityLabel={`${i === 0 ? 'Now' : hour(h.time, units)}, ${temp(h.temperature, units)}, ${labelOf(h.code)}${
                h.precipitationChance >= 20 ? `, ${h.precipitationChance}% chance of rain` : ''
              }`}
            >
              <GlassText style={[s.hourLabel, i === 0 && s.bold]}>{i === 0 ? 'Now' : hour(h.time, units)}</GlassText>
              <View style={s.hourIcon}>
                <WeatherIcon kind={kindOf(h.code)} isDay={h.isDay} size={26} />
                {h.precipitationChance >= 20 && <Chance value={h.precipitationChance} />}
              </View>
              <GlassText style={s.hourTemp}>{temp(h.temperature, units)}</GlassText>
            </View>
          ))}
        </ScrollView>
      </Section>

      {/* ten days, each on the week's temperature scale; tap one for its details */}
      <Section label="10-day forecast" icon="calendar">
        {f.daily.map((d, i) => (
          <View key={d.date}>
            {i > 0 && <Hairline />}
            <Pressable
              onPress={() => onDay(i)}
              style={({ pressed }) => [s.dayRow, pressed && s.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${day(d.date, i)}, ${labelOf(d.code)}, low ${temp(d.min, units)}, high ${temp(d.max, units)}`}
              accessibilityHint="Shows this day's details"
            >
              <GlassText style={s.dayName}>{day(d.date, i)}</GlassText>
              <View style={s.dayIcon}>
                <WeatherIcon kind={kindOf(d.code)} size={24} />
                {d.precipitationChance >= 20 && <Chance value={d.precipitationChance} />}
              </View>
              <GlassText style={[s.dayMin, secondary]}>{temp(d.min, units)}</GlassText>
              <RangeBar lo={lo} hi={hi} min={d.min} max={d.max} now={i === 0 ? f.current.temperature : undefined} />
              <GlassText style={s.dayMax}>{temp(d.max, units)}</GlassText>
            </Pressable>
          </View>
        ))}
      </Section>

      {/* details, two to a row, all the same size */}
      <View style={s.grid}>
        <Detail
          icon="thermometer"
          label="Feels like"
          value={temp(f.current.feelsLike, units)}
          note={f.current.feelsLike < f.current.temperature - 1 ? 'Wind makes it feel colder.' : 'Similar to the actual temperature.'}
        />
        <Detail icon="drop" label="Humidity" value={`${f.current.humidity}%`} note={f.current.humidity > 70 ? 'Humid.' : 'Comfortable.'} />
        <Detail icon="wind" label="Wind" value={speed(f.current.wind, units)} note={`From the ${compass(f.current.windDirection)}.`} />
        <Detail
          icon="uv"
          label="UV index"
          value={String(Math.round(today?.uv ?? 0))}
          note={(today?.uv ?? 0) >= 6 ? 'High. Use sun protection.' : 'Low to moderate.'}
        />
        <Detail
          icon="sunrise"
          label="Sunrise"
          value={today ? clock(today.sunrise, units) : '–'}
          note={today ? `Sunset: ${clock(today.sunset, units)}` : ''}
        />
        <Detail
          icon="gauge"
          label="Pressure"
          value={`${Math.round(f.current.pressure)}`}
          unit="hPa"
          note={f.current.pressure < 1000 ? 'Low: unsettled weather.' : 'Steady.'}
        />
      </View>
    </>
  )
}

function Detail({ icon, label, value, unit, note }: { icon: IconName; label: string; value: string; unit?: string; note: string }) {
  return (
    <Section label={label} icon={icon} fill style={s.detail} accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ''}. ${note}`}>
      <GlassText style={s.detailValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit && <GlassText style={s.detailUnit}> {unit}</GlassText>}
      </GlassText>
      <GlassText style={[s.detailNote, secondary]} numberOfLines={2}>
        {note}
      </GlassText>
    </Section>
  )
}

function MoreGlyph() {
  return <Icon name="more" size={24} strokeWidth={3.2} color={useGlassLabelColor()} />
}

const menuIcon =
  (name: IconName) =>
  ({ color }: { color: string }) => <Icon name={name} size={18} color={color} />

const s = StyleSheet.create({
  // empty state
  empty: { alignItems: 'center', gap: space.gap },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(127,127,127,0.18)',
  },
  emptyTitle: { ...type.title, textAlign: 'center' },
  emptyText: { ...type.subhead, fontWeight: '400', textAlign: 'center', opacity: 0.75, marginBottom: 4 },

  // hero: the city name sits on the ⋯ button's line, then the big number
  hero: { alignItems: 'center', paddingTop: (BUTTON - 41) / 2, paddingBottom: 16 },
  city: { ...type.largeTitle, fontWeight: '500', textAlign: 'center', paddingHorizontal: BUTTON + 8 },
  region: { ...type.subhead, opacity: 0.8, marginTop: 4 },
  temp: { ...type.hero, marginLeft: 24 }, // the degree sign hangs right: centre the digits
  condition: { ...type.title3, opacity: 0.9 },
  range: { ...type.title3, fontWeight: '500', marginTop: 2 },

  state: { alignItems: 'center', gap: space.gap },
  stateText: { ...type.subhead, fontWeight: '400', textAlign: 'center' },
  updated: { ...type.footnote, textAlign: 'center', opacity: 0.7, paddingVertical: 8 },

  alertTitle: { ...type.headline, color: '#fff' },
  alertText: { ...type.subhead, fontWeight: '400', color: '#fff', opacity: 0.9, marginTop: 2 },

  summary: { ...type.subhead, marginBottom: 12 },
  bleed: { marginHorizontal: -space.card },
  hours: { paddingHorizontal: space.card - 6 },
  hour: { width: 56, alignItems: 'center', gap: 8 },
  hourLabel: { ...type.footnote, fontWeight: '600' },
  bold: { fontWeight: '800' },
  hourIcon: { height: 40, alignItems: 'center' },
  hourTemp: { ...type.headline, fontVariant: ['tabular-nums'] },

  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: space.row + 4,
    gap: 10,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  pressed: { backgroundColor: 'rgba(127,127,127,0.18)' },
  dayName: { ...type.headline, width: 64 },
  dayIcon: { width: 36, alignItems: 'center' },
  dayMin: { ...type.headline, fontWeight: '500', width: 40, textAlign: 'right', fontVariant: ['tabular-nums'] },
  dayMax: { ...type.headline, width: 40, fontVariant: ['tabular-nums'] },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.gap },
  detail: { flexBasis: '40%', flexGrow: 1, aspectRatio: 1 },
  detailValue: { fontSize: 32, lineHeight: 38, fontWeight: '500', letterSpacing: -0.6 },
  detailUnit: { ...type.subhead },
  detailNote: { ...type.footnote, fontWeight: '400', marginTop: 'auto' },
})
