import { forwardRef, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Glass, type GlassProps } from "./Glass";
import { GlassText } from "./GlassText";
import type { GlassComponent, ViewRef } from "./context";

export type GlassCardProps = GlassProps & {
  /** Heading, drawn above the children. */
  title?: ReactNode;
  /** Smaller line under the title. */
  subtitle?: ReactNode;
  /** Anything to the right of the title (a button, an icon …). */
  accessory?: ReactNode;
  /** Drawn under the children, after a hairline. */
  footer?: ReactNode;
  /** Inner padding. Default 16 (overridden by padding in `style`). */
  padding?: number;
  /** Space between header, body and footer. Default 12. */
  gap?: number;
  titleStyle?: StyleProp<TextStyle>;
  subtitleStyle?: StyleProp<TextStyle>;
  /** Style of the wrapper around the children. */
  contentStyle?: StyleProp<ViewStyle>;
  /** Style of the title row. */
  headerStyle?: StyleProp<ViewStyle>;
  /** Style of the footer (it has a hairline on top by default). */
  footerStyle?: StyleProp<ViewStyle>;
};

/**
 * A glass card that replaces a View: it takes every View prop (style, layout, accessibility,
 * onLayout …) and draws itself as glass, so `<View style={s.card}>` becomes
 * `<GlassCard style={s.card}>`. Give it `onPress` and it becomes pressable and swells under the
 * finger. `title`, `subtitle`, `accessory` and `footer` are optional conveniences.
 */
export const GlassCard: GlassComponent<GlassCardProps> = forwardRef<ViewRef, GlassCardProps>(function GlassCard(
  {
    title,
    subtitle,
    accessory,
    footer,
    padding = 16,
    gap = 12,
    radius = 24,
    titleStyle,
    subtitleStyle,
    contentStyle,
    headerStyle,
    footerStyle,
    style,
    children,
    ...rest
  },
  ref,
) {
  const header = title != null || subtitle != null || accessory != null;
  // plain children with no extras: lay them out straight in the card, exactly like a View
  const plain = !header && footer == null && !contentStyle;
  return (
    <Glass ref={ref} radius={radius} {...rest} style={[{ padding }, style]}>
      {plain ? (
        children
      ) : (
        <>
          {header && (
            <View style={[s.header, { marginBottom: children != null ? gap : 0 }, headerStyle]}>
              <View style={s.headerText}>
                {title != null &&
                  (typeof title === "string" ? <GlassText style={[s.title, titleStyle]}>{title}</GlassText> : title)}
                {subtitle != null &&
                  (typeof subtitle === "string" ? (
                    <GlassText style={[s.subtitle, subtitleStyle]}>{subtitle}</GlassText>
                  ) : (
                    subtitle
                  ))}
              </View>
              {accessory}
            </View>
          )}
          {children != null && <View style={contentStyle}>{children}</View>}
          {footer != null && (
            <View style={[s.footer, { marginTop: gap, paddingTop: gap }, footerStyle]}>
              {typeof footer === "string" ? <GlassText style={s.subtitle}>{footer}</GlassText> : footer}
            </View>
          )}
        </>
      )}
    </Glass>
  );
});

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: "600" },
  subtitle: { fontSize: 13, opacity: 0.7 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(127,127,127,0.35)" },
});
