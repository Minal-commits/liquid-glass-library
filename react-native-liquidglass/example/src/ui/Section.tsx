import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { GlassCard, GlassText, useGlassLabelColor, type GlassTone } from '@minalranjit/react-native-liquidglass'
import { Icon, type IconName } from './Icons'
import { space, type } from './theme'

type Props = {
  /** The small label at the top: "Hourly forecast". */
  label: string
  icon?: IconName
  /** Right of the label (a chevron, a count …). */
  accessory?: ReactNode
  onPress?: () => void
  accessibilityLabel?: string
  tint?: string
  tintAmount?: number
  tone?: GlassTone
  style?: StyleProp<ViewStyle>
  /** The content fills the card's height (a fixed-size tile), so it can pin things to the bottom. */
  fill?: boolean
  children?: ReactNode
}

/**
 * The app's one card: a small label with an icon, a hairline, then the content. Every card on
 * every screen is built from it, so they line up and read the same.
 */
export function Section({ label, icon, accessory, onPress, accessibilityLabel, tint, tintAmount, tone, style, fill, children }: Props) {
  return (
    <GlassCard
      adaptive={!tone}
      tone={tone}
      tint={tint}
      tintAmount={tintAmount}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      padding={0}
      style={style}
    >
      <Head label={label} icon={icon} accessory={accessory} />
      <View style={[s.body, fill && s.fill]}>{children}</View>
    </GlassCard>
  )
}

/** Picks its colour from the glass it's on. */
function Head({ label, icon, accessory }: { label: string; icon?: IconName; accessory?: ReactNode }) {
  const color = useGlassLabelColor()
  return (
    <View style={s.head}>
      <View style={s.headRow}>
        {icon && (
          <View style={s.headIcon}>
            <Icon name={icon} size={14} color={color} strokeWidth={2.4} />
          </View>
        )}
        <GlassText style={s.label} numberOfLines={1}>
          {label}
        </GlassText>
        {accessory}
      </View>
      <Hairline />
    </View>
  )
}

/** A thin divider in the glass's own label colour, so it shows on light and dark glass. */
export function Hairline({ inset = 0 }: { inset?: number }) {
  const color = useGlassLabelColor()
  return <View style={[s.hairline, { backgroundColor: color, marginLeft: inset }]} />
}

const s = StyleSheet.create({
  head: { paddingHorizontal: space.card, paddingTop: 12 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 10 },
  headIcon: { opacity: 0.6 },
  label: { ...type.label, opacity: 0.6, flex: 1 },
  hairline: { height: StyleSheet.hairlineWidth, opacity: 0.25 },
  body: { padding: space.card, paddingTop: 12 },
  fill: { flex: 1 },
})
