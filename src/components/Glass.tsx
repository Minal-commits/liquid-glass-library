import {
  forwardRef,
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useRef,
  useState,
  type AllHTMLAttributes,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";
import { lensMaps, specularMap, type LensMaps } from "../core/lens";
import { useAdaptiveTone, useGlassLight, useGlassSettings, useRefractionSupport, mergeRefs } from "../react/hooks";
import { GlassFilter, filterId } from "./GlassFilter";
import { cx } from "./cx";

/*
  The one surface every component is made of. Give it a size and a corner radius and it draws
  its own lens: a Snell's-law displacement map for the rim (Chromium bends the backdrop with it),
  a specular highlight from the same surface, blur, tint and adaptive label colour.

  Variants follow Apple's Glass API:
    regular   blurs and adjusts luminosity to keep its label legible. Most things use it.
    clear     highly translucent, for glass over photos and video.
    prominent tinted (blue by default), for the one action people should find.
*/

export type GlassVariant = "regular" | "clear" | "prominent";

export type GlassOwnProps = {
  /** The element to render. Default "div". */
  as?: ElementType;
  /** regular | clear | prominent. Default "regular". */
  variant?: GlassVariant;
  /** A colour for the glass (any CSS colour). Prominent glass uses it at full strength. */
  tint?: string;
  /** Swell under the finger and settle with a bounce when pressed. */
  interactive?: boolean;
  /** Corner radius in px. Default: a capsule. */
  radius?: number;
  /** Width of the curved rim in px. Default: min(radius, 16). */
  bezel?: number;
  /** Glass height at the rim in px: more bends more. Default: bezel × 1.2. */
  thickness?: number;
  /** Index of refraction. Default: the page-wide "bend" setting (1.5). */
  ior?: number;
  /** How much more blue bends than red (the rainbow at the rim), 0 … 0.2. Default 0.05. */
  dispersion?: number;
  /** Strength of the rim light, 0 … 1. Default 0.9. */
  highlight?: number;
  /** Pick a light or dark label from what's underneath. Default true. */
  adaptive?: boolean;
  /** Glow under the finger when pressed. Default true. */
  touchLight?: boolean;
  children?: ReactNode;
};

export type GlassProps = GlassOwnProps & Omit<AllHTMLAttributes<HTMLElement>, keyof GlassOwnProps>;

export const Glass = forwardRef<HTMLElement, GlassProps>(function Glass(
  {
    as: Tag = "div",
    variant = "regular",
    tint,
    interactive = false,
    radius,
    bezel,
    thickness,
    ior,
    dispersion = 0.05,
    highlight = 0.9,
    adaptive = true,
    touchLight = true,
    className,
    style,
    children,
    ...rest
  },
  ref,
) {
  const id = filterId("lg", useId());
  const elRef = useRef<HTMLElement | null>(null);
  const imgRef = useRef<SVGFEImageElement | null>(null);
  const [maps, setMaps] = useState<LensMaps | null>(null);
  const refract = useRefractionSupport();
  useAdaptiveTone(elRef, adaptive);
  useGlassLight(touchLight);
  // the page-wide settings. Deferred, so dragging a slider stays smooth while every lens redraws.
  const g = useDeferredValue(useGlassSettings());

  const setRef = useCallback((n: HTMLElement | null) => mergeRefs(elRef, ref)(n), [ref]);

  // Draw the lens for the element's size. While it's resizing (a morph), the last map is
  // stretched over the new size right away, and a fresh one is drawn every so often and
  // once more when the size settles.
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    let timer = 0;
    let last = 0;
    const build = () => {
      last = performance.now();
      const w = Math.max(4, Math.round(el.offsetWidth));
      const h = Math.max(4, Math.round(el.offsetHeight));
      const r = Math.min(radius ?? h / 2, w / 2, h / 2);
      const bz = Math.max(1, Math.min((bezel ?? Math.min(r, 16)) * g.edge, r, Math.min(w, h) / 2));
      const o = {
        bezel: bz,
        height: Math.max(0.5, (thickness ?? bz * 1.2) * g.thickness),
        ior: Math.max(1.0001, ior ?? g.bend),
        radius: r,
      };
      setMaps(lensMaps(w, h, o));
      el.style.setProperty("--lg-spec", `url(${specularMap(w, h, o, -1, -1, Math.min(1.5, highlight * g.shine))})`);
    };
    const onResize = () => {
      const img = imgRef.current;
      if (img) {
        img.setAttribute("width", String(el.offsetWidth));
        img.setAttribute("height", String(el.offsetHeight));
      }
      clearTimeout(timer);
      if (performance.now() - last > 160) build();
      timer = window.setTimeout(build, 110);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);
    return () => {
      ro.disconnect();
      clearTimeout(timer);
    };
  }, [radius, bezel, thickness, ior, highlight, g.edge, g.thickness, g.bend, g.shine]);

  return (
    <Tag
      {...rest}
      ref={setRef}
      className={cx(
        "lg",
        variant === "prominent" && "lg-prominent",
        variant === "clear" && "lg-clear",
        interactive && "lg-press",
        className,
      )}
      data-refract={refract && maps ? "" : undefined}
      data-tinted={tint ? "" : undefined}
      data-glass-nolight={touchLight ? undefined : ""}
      style={
        {
          borderRadius: radius ?? 9999,
          ...(tint ? { "--lg-tint-color": tint } : null),
          ...style,
          "--lg-filter": `url(#${id})`,
        } as CSSProperties
      }
    >
      {children}
      {maps && (
        <GlassFilter
          id={id}
          href={maps.displacement}
          width={maps.width}
          height={maps.height}
          scale={maps.scale}
          dispersion={dispersion * g.rainbow}
          imageRef={imgRef}
        />
      )}
    </Tag>
  );
});
