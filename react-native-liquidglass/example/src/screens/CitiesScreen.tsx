import { useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import {
  GlassButton,
  GlassCard,
  GlassMenu,
  GlassMenuList,
  GlassMorph,
  GlassText,
  setGlassTabBarCollapsed,
  useGlassLabelColor,
} from '@minalranjit/react-native-liquidglass'
import { useAddCity } from '../CitySearch'
import { useSettingsSheet } from '../sheets/SettingsSheet'
import { Icon, type IconName } from '../ui/Icons'
import { BUTTON, Page } from '../ui/Page'
import { secondary, space, type } from '../ui/theme'
import { useToast } from '../ui/Toast'
import type { City } from '../weather/api'
import { alertsOf, labelOf } from '../weather/conditions'
import { temp } from '../weather/format'
import { useForecast, useWeather } from '../weather/store'

/*
  Saved cities, like iOS Weather's list: each card is the city and its weather at a glance; tap
  to show it on Today. Editing is one level deeper (⋯ → Edit list, or press and hold a card):
  then each card gets a remove button and a menu, and removing can be undone.
*/

export function CitiesScreen() {
  const { cities, selected, select, sortCities, refresh, forecasts } = useWeather()
  const addCity = useAddCity()
  const navigation = useNavigation<{ navigate: (name: string) => void }>()
  const openSettings = useSettingsSheet()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [sortBy, setSortBy] = useState<'name' | 'temperature' | null>(null)
  const current = selected ? forecasts[selected.id]?.data?.current : undefined
  const isEditing = editing && cities.length > 0

  const show = (id: number) => {
    select(id)
    setGlassTabBarCollapsed(false)
    navigation.navigate('Today')
  }

  const menu = (
    <GlassMenu
      adaptive
      label="City options"
      tint="#8E8E93"
      tintAmount={0.22}
      button={BUTTON}
      width={240}
      checks
      trigger={<Glyph name={isEditing ? 'check' : 'more'} />}
      items={[
        {
          label: isEditing ? 'Done' : 'Edit list',
          disabled: !cities.length,
          icon: menuIcon(isEditing ? 'check' : 'trash'),
          onPress: () => setEditing((e) => !e),
        },
        { label: 'Sort by name', checked: sortBy === 'name', onPress: () => (sortCities('name'), setSortBy('name')) },
        {
          label: 'Sort by temperature',
          checked: sortBy === 'temperature',
          onPress: () => (sortCities('temperature'), setSortBy('temperature')),
        },
        { label: 'Refresh all', icon: menuIcon('refresh'), onPress: () => refresh().then(() => toast({ message: 'All cities updated' })) },
        { label: 'Settings', icon: menuIcon('gear'), onPress: openSettings },
      ]}
    />
  )

  return (
    <Page
      route="Cities"
      title="Cities"
      sky={current ? { code: current.code, isDay: current.isDay } : { code: 2, isDay: true }}
      headerRight={menu}
      onRefresh={() => refresh()}
    >
      {cities.length === 0 && (
        <GlassCard adaptive padding={24} style={s.empty}>
          <GlassText style={s.emptyTitle}>No cities yet</GlassText>
          <GlassText style={[s.emptyText, secondary]}>Add the places you want to follow. Tap one to see its forecast on Today.</GlassText>
        </GlassCard>
      )}

      {cities.map((c) => (
        <CityCard
          key={c.id}
          city={c}
          showing={c.id === selected?.id}
          editing={isEditing}
          onShow={() => show(c.id)}
          onEdit={() => setEditing(true)}
        />
      ))}

      {isEditing ? (
        <GlassButton title="Done" variant="prominent" block onPress={() => setEditing(false)} />
      ) : (
        <GlassButton adaptive title="Add a city" block icon={<Glyph name="plus" size={18} />} onPress={addCity} />
      )}
    </Page>
  )
}

function CityCard({
  city,
  showing,
  editing,
  onShow,
  onEdit,
}: {
  city: City
  showing: boolean
  editing: boolean
  onShow: () => void
  onEdit: () => void
}) {
  const { settings, removeCity, moveToTop } = useWeather()
  const entry = useForecast(city.id)
  const toast = useToast()
  const [options, setOptions] = useState(false)
  const f = entry.data
  const today = f?.daily[0]
  const alerts = f && settings.alerts ? alertsOf(f).length : 0

  const remove = () => {
    const undo = removeCity(city.id)
    toast({ message: `Removed ${city.name}`, action: { label: 'Undo', onPress: undo } })
  }

  return (
    <GlassCard
      adaptive
      onPress={editing ? undefined : onShow}
      onLongPress={editing ? undefined : onEdit}
      accessibilityLabel={`${city.name}${f ? `, ${temp(f.current.temperature, settings)}, ${labelOf(f.current.code)}` : ''}${
        showing ? ', showing on Today' : ''
      }`}
      accessibilityHint={editing ? undefined : 'Shows its forecast. Press and hold to edit the list.'}
      padding={space.card}
    >
      <View style={s.row}>
        {editing && (
          <GlassButton
            round
            size="sm"
            tint="#FF453A"
            tintAmount={0.9}
            accessibilityLabel={`Remove ${city.name}`}
            icon={<Icon name="minus" size={16} color="#fff" strokeWidth={3} />}
            onPress={remove}
          />
        )}

        {/* left: where, and what it's doing */}
        <View style={s.left}>
          <View style={s.nameRow}>
            <GlassText style={s.name} numberOfLines={1}>
              {city.name}
            </GlassText>
            {showing && !editing && <Glyph name="pin" size={14} />}
          </View>
          <GlassText style={[s.region, secondary]} numberOfLines={1}>
            {city.region}
          </GlassText>
          <View style={s.spacer} />
          <View style={s.bottomRow}>
            <GlassText style={s.condition} numberOfLines={1}>
              {f ? labelOf(f.current.code) : entry.error ? 'Offline' : ' '}
            </GlassText>
            {alerts > 0 && (
              <View style={s.badge}>
                <Icon name="alert" size={11} color="#fff" strokeWidth={2.6} />
                <GlassText style={s.badgeText}>{alerts}</GlassText>
              </View>
            )}
          </View>
        </View>

        {/* right: how warm, and the day's range */}
        {editing ? (
          // per-city options: a glass button that grows into a panel (GlassMorph + GlassMenuList)
          <GlassMorph
            open={options}
            onOpenChange={setOptions}
            from={{ w: 36, h: 36, r: 18 }}
            to={{ w: 210, h: 3 * 44 + 12, r: 20 }}
            label={`${city.name} options`}
            trigger={<Glyph name="more" size={18} />}
            tint="#8E8E93"
            tintAmount={0.18}
          >
            <GlassMenuList
              itemHeight={44}
              items={[
                { label: 'Show forecast', icon: menuIcon('today') },
                { label: 'Move to top', icon: menuIcon('top') },
                { label: 'Remove', icon: menuIcon('trash'), danger: true },
              ]}
              onSelect={(i) => {
                setOptions(false)
                if (i === 0) onShow()
                else if (i === 1) moveToTop(city.id)
                else remove()
              }}
            />
          </GlassMorph>
        ) : (
          <View style={s.right}>
            {f ? (
              <GlassText style={s.temp}>{temp(f.current.temperature, settings)}</GlassText>
            ) : entry.error ? null : (
              <ActivityIndicator style={s.loading} />
            )}
            <View style={s.spacer} />
            {today && (
              <GlassText style={s.range}>
                H:{temp(today.max, settings)} L:{temp(today.min, settings)}
              </GlassText>
            )}
          </View>
        )}
      </View>
    </GlassCard>
  )
}

function Glyph({ name, size = 24 }: { name: IconName; size?: number }) {
  return <Icon name={name} size={size} strokeWidth={name === 'more' ? 3.2 : 2.2} color={useGlassLabelColor()} />
}

const menuIcon =
  (name: IconName) =>
  ({ color }: { color: string }) => <Icon name={name} size={18} color={color} />

const CARD = 112 - space.card * 2

const s = StyleSheet.create({
  empty: { gap: 6 },
  emptyTitle: { ...type.title },
  emptyText: { ...type.subhead, fontWeight: '400' },

  row: { flexDirection: 'row', alignItems: 'center', gap: space.gap, minHeight: CARD },
  left: { flex: 1, alignSelf: 'stretch' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { ...type.title, flexShrink: 1 },
  region: { ...type.footnote, marginTop: 1 },
  spacer: { flex: 1, minHeight: 8 },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  condition: { ...type.subhead, flexShrink: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FF9F0A',
    borderRadius: 9,
    height: 18,
    paddingHorizontal: 6,
  },
  badgeText: { fontSize: 11, lineHeight: 13, fontWeight: '800', color: '#fff' },

  right: { alignItems: 'flex-end', alignSelf: 'stretch' },
  temp: { fontSize: 48, lineHeight: 52, fontWeight: '300', letterSpacing: -1.2, fontVariant: ['tabular-nums'], marginTop: -4 },
  loading: { marginTop: 12 },
  range: { ...type.subhead, fontVariant: ['tabular-nums'] },
})
