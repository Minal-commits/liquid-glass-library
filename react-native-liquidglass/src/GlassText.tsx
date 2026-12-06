import { forwardRef, type ComponentRef, type ForwardRefExoticComponent, type RefAttributes } from "react";
import { Text, type TextProps } from "react-native";
import { useGlassLabelColor } from "./context";

/** Text that picks a light or dark colour from the glass it sits on. */
export const GlassText: ForwardRefExoticComponent<TextProps & RefAttributes<ComponentRef<typeof Text>>> = forwardRef<ComponentRef<typeof Text>, TextProps>(function GlassText({ style, ...rest }, ref) {
  const color = useGlassLabelColor();
  return <Text ref={ref} {...rest} style={[{ color, fontSize: 16 }, style]} />;
});
