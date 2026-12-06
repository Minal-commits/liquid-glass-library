import { forwardRef, type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";
import { Glass, type GlassOwnProps } from "./Glass";
import { cx } from "./cx";

export type GlassButtonSize = "sm" | "md" | "lg";

export type GlassButtonProps = Omit<GlassOwnProps, "as" | "interactive"> &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof GlassOwnProps> & {
    /** sm (32px), md (44px) or lg (56px). Default "md". */
    size?: GlassButtonSize;
    /** A circle instead of a capsule (for an icon on its own). */
    round?: boolean;
    children?: ReactNode;
  };

// the lens for each size: rim width and thickness in px
const LENS: Record<GlassButtonSize, { bezel: number; thickness: number }> = {
  sm: { bezel: 12, thickness: 15 },
  md: { bezel: 16, thickness: 20 },
  lg: { bezel: 20, thickness: 26 },
};

/**
 * A glass button: regular, clear or prominent (tinted). It swells under the finger and
 * settles with a bounce.
 */
export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(function GlassButton(
  { size = "md", round = false, variant = "regular", className, type = "button", bezel, thickness, children, ...rest },
  ref,
) {
  const lens = LENS[size];
  return (
    <Glass
      {...rest}
      as="button"
      type={type}
      ref={ref as Ref<HTMLElement>}
      variant={variant}
      interactive
      bezel={bezel ?? lens.bezel}
      thickness={thickness ?? lens.thickness}
      className={cx("lg-btn", className)}
      data-size={size}
      data-round={round ? "" : undefined}
    >
      {children}
    </Glass>
  );
});
