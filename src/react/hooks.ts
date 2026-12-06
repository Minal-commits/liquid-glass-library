import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MutableRefObject,
  type Ref,
  type RefObject,
  type UIEvent,
} from "react";
import { GLASS_DEFAULTS, getGlassSettings, subscribeGlassSettings, type GlassSettings } from "../core/settings";
import { watchTone } from "../core/tone";
import { installGlassLight } from "../core/light";
import { supportsRefraction } from "../core/support";

const noop = () => () => {};

/** The page-wide glass settings (defaults on the server and during hydration). */
export function useGlassSettings(): GlassSettings {
  return useSyncExternalStore(subscribeGlassSettings, getGlassSettings, () => GLASS_DEFAULTS);
}

/** true in browsers that can bend the backdrop (Chromium). false on the server and elsewhere. */
export function useRefractionSupport(): boolean {
  return useSyncExternalStore(noop, supportsRefraction, () => false);
}

/** Keep data-tone="light" | "dark" on the element in step with what's underneath it. */
export function useAdaptiveTone(ref: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    return watchTone(el);
  }, [ref, enabled]);
}

/** Turn on the page-wide touch light (the glass glows under your finger). */
export function useGlassLight(enabled = true) {
  useEffect(() => {
    if (enabled) installGlassLight();
  }, [enabled]);
}

/**
 * Split on scroll down, merge on scroll up: hand `onScroll` to a scroll container and `split`
 * to a GlassTabBar's search.
 */
export function useScrollSplit(disabled = false) {
  const lastY = useRef(0);
  const [split, setSplit] = useState(false);
  const onScroll = (e: UIEvent<HTMLElement>) => {
    if (disabled) return;
    const y = e.currentTarget.scrollTop;
    const dy = y - lastY.current;
    lastY.current = y;
    if (y < 24) setSplit(false);
    else if (dy > 3) setSplit(true);
    else if (dy < -6) setSplit(false);
  };
  return { split, setSplit, onScroll };
}

/** Merge several refs into one callback ref. */
export function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (node: T | null) => {
    for (const r of refs) {
      if (typeof r === "function") r(node);
      else if (r) (r as MutableRefObject<T | null>).current = node;
    }
  };
}
