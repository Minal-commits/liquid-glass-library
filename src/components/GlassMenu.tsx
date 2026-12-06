import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { Glass } from "./Glass";
import { cx } from "./cx";

/* ---------- Morph: a glass button that grows into a panel ---------- */

/** A size and corner radius, px. */
export type GlassBox = { w: number; h: number; r: number };

export type GlassMorphProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The closed button. */
  from: GlassBox;
  /** The panel it becomes. */
  to: GlassBox;
  /** The corner it grows out of. Default "right". */
  anchor?: "left" | "right";
  /** Accessible name of the trigger. */
  label: string;
  /** What the closed button shows. */
  trigger: ReactNode;
  /** The panel's contents. */
  children: ReactNode;
  className?: string;
};

/**
 * The button doesn't open a menu, it becomes one: the glass grows out of its corner on a spring
 * and the contents fade in after it. Tapping outside or pressing Escape closes it.
 */
export function GlassMorph({ open, onOpenChange, from, to, anchor = "right", label, trigger, children, className }: GlassMorphProps) {
  const slotRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // closed contents can't be focused or clicked (set directly: React 18 and 19 spell `inert` differently)
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.inert = !open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!slotRef.current?.contains(e.target as Node)) onOpenChange(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, onOpenChange]);

  const b = open ? to : from;
  return (
    <div ref={slotRef} className={cx("lg-morph-slot", className)} style={{ width: from.w, height: from.h }}>
      <Glass
        className="lg-morph"
        interactive
        data-open={open ? "" : undefined}
        radius={b.r}
        bezel={Math.min(14, from.h / 2)}
        style={{ width: b.w, height: b.h, [anchor]: 0 }}
      >
        <button
          type="button"
          className="lg-morph-trigger"
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => onOpenChange(!open)}
          style={{ width: from.w, height: from.h, [anchor]: 0 }}
        >
          {trigger}
        </button>
        <div ref={bodyRef} className="lg-morph-body" style={{ width: to.w, [anchor]: 0 }}>
          {children}
        </div>
      </Glass>
    </div>
  );
}

/* ---------- Menu rows ---------- */

export type GlassMenuItem = {
  label: string;
  icon?: ReactNode;
  /** Red, for destructive actions. */
  danger?: boolean;
  /** Shows a tick (with `checks` on the list). */
  checked?: boolean;
  disabled?: boolean;
};

export type GlassMenuListProps = {
  items: GlassMenuItem[];
  /** Row height, px. Default 42. */
  itemHeight?: number;
  onSelect: (index: number) => void;
  /** Leave room for a tick before each row (radio-style options). */
  checks?: boolean;
};

const Tick = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12.5 10 17l9-10" />
  </svg>
);

/**
 * Options that work like Apple's: tap one, or press one, slide through the others (the highlight
 * follows the finger and the row under it swells) and let go on the one you want.
 */
export function GlassMenuList({ items, itemHeight = 42, onSelect, checks = false }: GlassMenuListProps) {
  const [hi, setHi] = useState(-1);
  const press = useRef<number | null>(null); // the pointer that's pressing, if any
  // which row is under the finger, from the list's box (touch sends no enter/leave while a finger is down)
  const rowAt = (e: RPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return -1;
    const i = Math.min(items.length - 1, Math.floor(((e.clientY - r.top) / r.height) * items.length));
    return items[i]?.disabled ? -1 : i;
  };
  return (
    <div
      className="lg-menu"
      role="menu"
      style={{ "--lg-item": `${itemHeight}px` } as CSSProperties}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        press.current = e.pointerId;
        // keep getting moves when the finger slides off a row (or out of the menu)
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* not capturable */
        }
        setHi(rowAt(e));
      }}
      onPointerMove={(e) => {
        if (press.current === e.pointerId || e.pointerType === "mouse") setHi(rowAt(e));
      }}
      onPointerUp={(e) => {
        if (press.current !== e.pointerId) return;
        press.current = null;
        const i = rowAt(e);
        setHi(-1);
        if (i >= 0) onSelect(i); // whatever you let go on is what you get
      }}
      onPointerCancel={() => {
        press.current = null;
        setHi(-1);
      }}
      onPointerLeave={() => {
        if (press.current === null) setHi(-1);
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="lg-menu-hi" aria-hidden style={{ transform: `translateY(${Math.max(hi, 0) * itemHeight}px)`, opacity: hi < 0 ? 0 : 1 }} />
      {items.map((it, i) => (
        <button
          key={`${it.label}-${i}`}
          type="button"
          role={checks ? "menuitemradio" : "menuitem"}
          aria-checked={checks ? !!it.checked : undefined}
          disabled={it.disabled}
          className="lg-menu-item"
          data-danger={it.danger ? "" : undefined}
          data-hi={hi === i ? "" : undefined}
          style={{ "--lg-i": i } as CSSProperties}
          onFocus={() => setHi(i)}
          onBlur={() => setHi((h) => (h === i ? -1 : h))}
          onClick={(e) => {
            if (e.detail === 0) onSelect(i); // keyboard
          }}
        >
          {checks && <span className="lg-menu-check">{it.checked && <Tick />}</span>}
          <span className="lg-menu-label">{it.label}</span>
          {it.icon && <span className="lg-menu-icon">{it.icon}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- Menu: the two together ---------- */

export type GlassMenuProps = {
  items: GlassMenuItem[];
  onSelect: (index: number) => void;
  /** What the closed button shows (an icon, or a short label). */
  trigger: ReactNode;
  /** Accessible name of the button. */
  label: string;
  /** The closed button: a circle of this size, or a box. Default 40. */
  button?: number | GlassBox;
  /** Menu width, px. Default 214. */
  width?: number;
  itemHeight?: number;
  checks?: boolean;
  anchor?: "left" | "right";
  /** Controlled open state (optional). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/** A glass button that morphs into a menu of options. */
export function GlassMenu({
  items,
  onSelect,
  trigger,
  label,
  button = 40,
  width = 214,
  itemHeight = 42,
  checks,
  anchor = "right",
  open: openProp,
  onOpenChange,
  className,
}: GlassMenuProps) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const change = useCallback(
    (o: boolean) => {
      setOpenState(o);
      onOpenChange?.(o);
    },
    [onOpenChange],
  );
  const from = typeof button === "number" ? { w: button, h: button, r: button / 2 } : button;
  const to = { w: width, h: items.length * itemHeight + 12, r: Math.min(24, from.r + 4) };
  return (
    <GlassMorph open={open} onOpenChange={change} from={from} to={to} anchor={anchor} label={label} trigger={trigger} className={className}>
      <GlassMenuList
        items={items}
        itemHeight={itemHeight}
        checks={checks}
        onSelect={(i) => {
          change(false);
          onSelect(i);
        }}
      />
    </GlassMorph>
  );
}
