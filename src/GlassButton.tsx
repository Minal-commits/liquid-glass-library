import { forwardRef, type ReactNode } from 'react'
import { type StyleProp, type TextStyle } from 'react-native'
import type { GlassComponent, ViewRef } from './context'
import { Glass, type GlassProps } from './Glass'
import { GlassText } from './GlassText'

export type GlassButtonSize = 'sm' | 'md' | 'lg'

/** A button's dimensions, for sizes of your own. */
export type GlassButtonMetrics = { height: number; paddingHorizontal?: number; fontSize?: number; gap?: number }

export type GlassButtonProps = Omit<GlassProps, 'interactive'> & {
  /** sm (32), md (44), lg (56), or your own metrics. Default "md". */
  size?: GlassButtonSize | GlassButtonMetrics
  /** A circle instead of a capsule (for an icon on its own). */
  round?: boolean
  /** The label. Or pass children for anything else. */
  title?: string
  /** An icon beside the label. */
  icon?: ReactNode
  /** Which side of the label the icon goes. Default "left". */
  iconPosition?: 'left' | 'right'
  /** Label colour. Default: picked from the glass (white on dark, dark on light). */
  color?: string
  titleStyle?: StyleProp<TextStyle>
  /** Swell under the finger. Default true. */
  interactive?: boolean
  /** Stretch to the width of its container instead of hugging the label. */
  block?: boolean
}

const SIZE: Record<GlassButtonSize, Required<GlassButtonMetrics>> = {
  sm: { height: 32, paddingHorizontal: 12, fontSize: 13, gap: 5 },
  md: { height: 44, paddingHorizontal: 18, fontSize: 16, gap: 6 },
  lg: { height: 56, paddingHorizontal: 22, fontSize: 18, gap: 8 },
}

/**
 * A glass button: regular, clear or prominent (tinted). It swells under the finger and
 * settles with a bounce. Every Glass option (tint, intensity, bezel …) works on it too.
 */
export const GlassButton: GlassComponent<GlassButtonProps> = forwardRef<ViewRef, GlassButtonProps>(function GlassButton(
  {
    size = 'md',
    round = false,
    title,
    icon,
    iconPosition = 'left',
    color,
    titleStyle,
    interactive = true,
    block = false,
    style,
    children,
    accessibilityLabel,
    ...rest
  },
  ref
) {
  const k = typeof size === 'string' ? SIZE[size] : { ...SIZE.md, ...size }
  return (
    <Glass
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      {...rest}
      interactive={interactive}
      style={[
        {
          height: k.height,
          minWidth: k.height,
          paddingHorizontal: round ? 0 : k.paddingHorizontal,
          flexDirection: iconPosition === 'right' ? 'row-reverse' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: k.gap,
          alignSelf: block ? 'stretch' : 'flex-start',
        },
        round && { width: k.height },
        style,
      ]}
    >
      {icon}
      {title != null && (
        <GlassText numberOfLines={1} style={[{ fontSize: k.fontSize, fontWeight: '600' }, color != null && { color }, titleStyle]}>
          {title}
        </GlassText>
      )}
      {children}
    </Glass>
  )
})
