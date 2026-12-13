import { Children, Fragment, createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  GLASS_DEFAULTS,
  GlassBottomSheet,
  GlassBottomSheetScrollView,
  GlassButton,
  GlassSwitch,
  GlassText,
  isGlassDefault,
  resetGlassSettings,
  setGlassSettings,
  supportsSystemGlass,
  useGlassLabelColor,
  useGlassSettings,
  type GlassSettings,
} from '@minalranjit/react-native-liquidglass'
import { Icon } from '../ui/Icons'
import { Hairline } from '../ui/Section'
import { space, type } from '../ui/theme'
import { useWeather } from '../weather/store'

/*
  Settings in a sheet, opened from any page's ⋯ menu with useSettingsSheet():
    - the app's own settings (units, clock, alerts, accent), from the weather store;
    - the library's app-wide glass settings (setGlassSettings): every glass surface follows live.
*/

const Ctx = createContext<() => void>(() => {})

/** Opens the settings sheet. */
export const useSettingsSheet = () => useContext(Ctx)

/** `backdropId`: the page showing now, which the sheet's glass bends. */
export function SettingsSheetProvider({ children, backdropId }: { children: ReactNode; backdropId?: string }) {
  const [open, setOpen] = useState(false)
  const show = useCallback(() => setOpen(true), [])
  return (
    <Ctx.Provider value={show}>
      {children}
      <SettingsSheet open={open} onOpenChange={setOpen} backdropId={backdropId} />
    </Ctx.Provider>
  )
}

const TINTS = [
  { name: 'None', color: '#ffffff', amount: 0 },
  { name: 'Blue', color: '#0A84FF', amount: 0.18 },
  { name: 'Mint', color: '#30D158', amount: 0.16 },
  { name: 'Amber', color: '#FF9F0A', amount: 0.18 },
  { name: 'Pink', color: '#FF375F', amount: 0.16 },
]

/** The glass settings that are multipliers or a value, with their step and bounds. */
const STEPPERS: { key: keyof GlassSettings; label: string; step: number; min: number; max: number; format: (v: number) => string }[] = [
  { key: 'frost', label: 'Frost', step: 0.25, min: 0, max: 2.5, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'thickness', label: 'Thickness', step: 0.25, min: 0, max: 3, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'bend', label: 'Bend (index of refraction)', step: 0.1, min: 1, max: 2.2, format: (v) => v.toFixed(1) },
  { key: 'rainbow', label: 'Colour split', step: 0.5, min: 0, max: 4, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'shine', label: 'Rim light', step: 0.25, min: 0, max: 2, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'vivid', label: 'Vibrancy', step: 0.25, min: 0, max: 3, format: (v) => `${Math.round(v * 100)}%` },
]

function SettingsSheet({ open, onOpenChange, backdropId }: { open: boolean; onOpenChange: (open: boolean) => void; backdropId?: string }) {
  const insets = useSafeAreaInsets()
  const { settings, setSettings } = useWeather()
  const glass = useGlassSettings()

  return (
    <GlassBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      detents={[0.62, 'large']}
      glass={{ backdropId }}
      topInset={insets.top}
      bottomInset={insets.bottom}
      accessibilityLabel="Settings"
    >
      <GlassText style={s.title}>Settings</GlassText>
      <GlassBottomSheetScrollView contentContainerStyle={s.list}>
        <Section title="Weather" footer="Alerts warn about storms, strong wind, heavy rain, high UV, heat and cold.">
          <Toggle label="Fahrenheit and mph" value={settings.fahrenheit} onChange={(v) => setSettings({ fahrenheit: v })} />
          <Toggle label="24-hour time" value={settings.hour24} onChange={(v) => setSettings({ hour24: v })} />
          <Toggle label="Weather alerts" value={settings.alerts} onChange={(v) => setSettings({ alerts: v })} />
          <Toggle
            label="Accent follows the weather"
            value={settings.accentFromWeather}
            onChange={(v) => setSettings({ accentFromWeather: v })}
          />
        </Section>

        <Section
          title="Glass"
          footer={
            supportsSystemGlass()
              ? 'On iOS 26 the system draws the glass.'
              : 'System Liquid Glass needs iOS 26. This device draws its own glass.'
          }
        >
          <Toggle
            label="System Liquid Glass"
            value={settings.systemGlass}
            disabled={!supportsSystemGlass()}
            onChange={(v) => setSettings({ systemGlass: v })}
          />
        </Section>

        <Section title="Fine-tune the glass" footer="Every glass surface in the app follows these, live.">
          {STEPPERS.map((st) => (
            <Stepper
              key={st.key}
              label={st.label}
              value={st.format(glass[st.key] as number)}
              changed={glass[st.key] !== GLASS_DEFAULTS[st.key]}
              onStep={(dir) => {
                const v = Math.round(((glass[st.key] as number) + dir * st.step) * 100) / 100
                setGlassSettings({ [st.key]: Math.max(st.min, Math.min(st.max, v)) })
              }}
            />
          ))}
          <View style={s.tintRow}>
            <GlassText style={s.rowLabel}>Tint</GlassText>
            <View style={s.tints}>
              {TINTS.map((t) => {
                const picked = t.amount === 0 ? glass.tintAmount === 0 : glass.tint === t.color && glass.tintAmount > 0
                return (
                  <GlassButton
                    key={t.name}
                    round
                    size="md"
                    accessibilityLabel={`${t.name} tint`}
                    accessibilityState={{ selected: picked }}
                    tint={t.amount ? t.color : undefined}
                    tintAmount={t.amount ? 0.7 : undefined}
                    style={picked ? s.tintPicked : undefined}
                    icon={picked ? <Icon name="check" size={18} color={t.amount ? '#fff' : '#1c1c1e'} strokeWidth={2.6} /> : undefined}
                    onPress={() => setGlassSettings({ tint: t.color, tintAmount: t.amount })}
                  />
                )
              })}
            </View>
          </View>
        </Section>

        <GlassButton title="Reset glass" block disabled={isGlassDefault(glass)} icon={<ResetIcon />} onPress={resetGlassSettings} />

        <GlassText style={s.credit}>Weather data by Open-Meteo.com</GlassText>
      </GlassBottomSheetScrollView>
    </GlassBottomSheet>
  )
}

/** An inset group, like iOS Settings: a label above, rows with hairlines between, a note below. */
function Section({ title, footer, children }: { title: string; footer?: string; children: ReactNode }) {
  const rows = Children.toArray(children)
  return (
    <View style={s.section}>
      <GlassText style={s.sectionTitle}>{title}</GlassText>
      <View style={s.sectionBody}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <Hairline />}
            {row}
          </Fragment>
        ))}
      </View>
      {footer != null && <GlassText style={s.footer}>{footer}</GlassText>}
    </View>
  )
}

function Toggle({
  label,
  note,
  value,
  onChange,
  disabled,
}: {
  label: string
  note?: string
  value: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <GlassText style={s.rowLabel}>{label}</GlassText>
        {note != null && <GlassText style={s.note}>{note}</GlassText>}
      </View>
      <GlassSwitch value={value} onValueChange={onChange} disabled={disabled} accessibilityLabel={label} />
    </View>
  )
}

function Stepper({ label, value, changed, onStep }: { label: string; value: string; changed: boolean; onStep: (dir: 1 | -1) => void }) {
  const color = useGlassLabelColor()
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <GlassText style={s.rowLabel}>{label}</GlassText>
        <GlassText style={[s.note, changed && s.changed]}>{value}</GlassText>
      </View>
      <View
        style={s.stepper}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        <GlassButton
          round
          size="sm"
          icon={<Icon name="minus" size={16} color={color} />}
          onPress={() => onStep(-1)}
          accessibilityLabel={`Less ${label}`}
        />
        <GlassButton
          round
          size="sm"
          icon={<Icon name="plus" size={16} color={color} />}
          onPress={() => onStep(1)}
          accessibilityLabel={`More ${label}`}
        />
      </View>
    </View>
  )
}

function ResetIcon() {
  return <Icon name="refresh" size={16} color={useGlassLabelColor()} />
}

const s = StyleSheet.create({
  title: { ...type.title, paddingHorizontal: 20, paddingBottom: 8 },
  list: { paddingHorizontal: space.edge, paddingBottom: 32, gap: 24 },
  section: { gap: 6 },
  sectionTitle: { ...type.label, opacity: 0.6, paddingHorizontal: space.card },
  sectionBody: { borderRadius: 14, backgroundColor: 'rgba(127,127,127,0.14)', paddingLeft: space.card, overflow: 'hidden' },
  footer: { ...type.footnote, fontWeight: '400', opacity: 0.6, paddingHorizontal: space.card },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: space.gap, paddingVertical: 8, paddingRight: space.card },
  rowLabel: { ...type.body },
  note: { ...type.footnote, fontWeight: '400', opacity: 0.6, marginTop: 1 },
  changed: { opacity: 1, fontWeight: '700' },
  stepper: { flexDirection: 'row', gap: 8 },
  tintRow: { paddingVertical: 12, paddingRight: space.card, gap: 10 },
  tints: { flexDirection: 'row', gap: 10 },
  tintPicked: { borderWidth: 2, borderColor: 'rgba(127,127,127,0.6)' },
  credit: { ...type.footnote, fontWeight: '400', opacity: 0.5, textAlign: 'center' },
})
