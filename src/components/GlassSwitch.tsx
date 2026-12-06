import { useRef, useState, type ButtonHTMLAttributes } from "react";
import { Glass } from "./Glass";
import { cx } from "./cx";

export type GlassSwitchProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "role"> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Accessible name, when there's no visible <label> around it. */
  label?: string;
  /** "ios" (51 × 31) or "mac" (44 × 26). Default "ios". */
  size?: "ios" | "mac";
};

/**
 * A switch whose knob is a solid white pill at rest. Press it and the knob turns to clear glass,
 * wide enough to see the track bend through it. Drag it across, or tap.
 */
export function GlassSwitch({ checked, onChange, label, size = "ios", disabled, className, ...rest }: GlassSwitchProps) {
  const knob = size === "ios" ? 27 : 22;
  const TRAVEL = size === "ios" ? 20 : 18;
  const [active, setActive] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ id: number; sx: number; k: number; moved: boolean } | null>(null);

  const x = drag ?? (checked ? TRAVEL : 0);
  return (
    <button
      {...rest}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label ?? rest["aria-label"]}
      disabled={disabled}
      className={cx("lg-switch", className)}
      data-size={size}
      data-on={(drag != null ? drag > TRAVEL / 2 : checked) ? "" : undefined}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* not capturable */
        }
        const el = e.currentTarget;
        // the switch may be drawn scaled: measure in its own pixels
        const k = el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1;
        start.current = { id: e.pointerId, sx: e.clientX, k, moved: false };
        setActive(true);
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        const dx = (e.clientX - s.sx) / s.k;
        if (!s.moved && Math.abs(dx) > 3) s.moved = true;
        if (s.moved) setDrag(Math.max(0, Math.min(TRAVEL, (checked ? TRAVEL : 0) + dx)));
      }}
      onPointerUp={(e) => {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        start.current = null;
        setActive(false);
        onChange(s.moved && drag != null ? drag > TRAVEL / 2 : !checked);
        setDrag(null);
      }}
      onPointerCancel={() => {
        start.current = null;
        setActive(false);
        setDrag(null);
      }}
      onClick={(e) => {
        if (e.detail === 0 && !disabled) onChange(!checked); // keyboard
      }}
    >
      <Glass
        as="span"
        className="lg-switch-knob"
        data-active={active ? "" : undefined}
        data-dragging={drag != null ? "" : undefined}
        adaptive={false}
        radius={knob / 2}
        bezel={knob / 2 - 2}
        thickness={knob * 0.6}
        style={{ transform: `translateX(${x}px) scale(${active ? "1.5, 1.3" : "1, 1"})` }}
      />
    </button>
  );
}
