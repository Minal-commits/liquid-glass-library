/*
  Touch light, the way iOS glass does it. At rest the glass is quiet. Press it and light gathers
  under your finger, follows it while you hold, and spills faintly into glass nearby. Let go and
  it fades. With a mouse, a dimmer light follows the pointer while it's over the glass.

  One listener for the whole page. It writes a few CSS variables on the surface under the pointer
  (--lg-lx, --lg-ly: where; --lg-lr: how big; --lg-lo: how bright; --lg-lt: how fast) and the
  stylesheet draws the light (.lg::after, .lg-tabbar-glass::after).

  Light spills only into glass inside the same [data-glass-scope] element (or the whole page).
*/

const SURFACE = ".lg, .lg-tabbar";
const SCOPE = "[data-glass-scope]";
const NEAR = 110; // px: how far the light reaches into neighbouring glass

const HOVER = { o: 0.45, r: 60 };
const PRESS = { o: 1 };
const IN = "140ms";
const OUT = "520ms";

// which surface lights up for an element under the pointer
function surfaceOf(t: EventTarget | null): HTMLElement | null {
  if (!(t instanceof Element)) return null;
  if (t.closest("[data-glass-nolight]")) return null;
  const tb = t.closest<HTMLElement>(".lg-tabbar");
  if (tb) return tb; // the tab bar is one piece of glass, whatever part you touch
  const sw = t.closest(".lg-switch");
  if (sw) return sw.querySelector<HTMLElement>(".lg-switch-knob");
  return t.closest<HTMLElement>(SURFACE);
}

function light(el: HTMLElement, x: number, y: number, o: number, r: number, speed: string) {
  const b = el.getBoundingClientRect();
  const k = el.offsetWidth ? b.width / el.offsetWidth : 1; // scaled ancestors
  const s = el.style;
  s.setProperty("--lg-lx", `${(x - b.left) / k}px`);
  s.setProperty("--lg-ly", `${(y - b.top) / k}px`);
  s.setProperty("--lg-lr", `${r}px`);
  s.setProperty("--lg-lt", speed);
  s.setProperty("--lg-lo", String(o));
}
const dim = (el: HTMLElement) => {
  el.style.setProperty("--lg-lt", OUT);
  el.style.setProperty("--lg-lo", "0");
};

let hovered: HTMLElement | null = null;
let pressed: { id: number; el: HTMLElement; near: HTMLElement[] } | null = null;

// bigger glass gets a bigger pool of light, within reason
const pressRadius = (el: HTMLElement) => Math.max(46, Math.min(130, Math.min(el.offsetWidth, el.offsetHeight) * 1.6));

function spill(el: HTMLElement, x: number, y: number): HTMLElement[] {
  const scope: ParentNode = el.closest(SCOPE) ?? document;
  const out: HTMLElement[] = [];
  scope.querySelectorAll<HTMLElement>(SURFACE).forEach((o) => {
    if (o === el || o.contains(el) || el.contains(o) || !o.offsetWidth) return;
    const b = o.getBoundingClientRect();
    // distance from the finger to the nearest point of the other surface
    const nx = Math.max(b.left, Math.min(x, b.right));
    const ny = Math.max(b.top, Math.min(y, b.bottom));
    const d = Math.hypot(x - nx, y - ny);
    if (d > NEAR) return;
    light(o, nx, ny, 0.5 * (1 - d / NEAR), 56, IN);
    out.push(o);
  });
  return out;
}

function onDown(e: PointerEvent) {
  if (e.button !== 0) return;
  const el = surfaceOf(e.target);
  if (!el) return;
  if (pressed) release();
  light(el, e.clientX, e.clientY, PRESS.o, pressRadius(el), IN);
  pressed = { id: e.pointerId, el, near: spill(el, e.clientX, e.clientY) };
}

function onMove(e: PointerEvent) {
  if (pressed && e.pointerId === pressed.id) {
    const { el } = pressed;
    light(el, e.clientX, e.clientY, PRESS.o, pressRadius(el), "0ms");
    el.style.setProperty("--lg-lt", IN); // follow the finger, but keep fading in/out smoothly
    pressed.near.forEach(dim);
    pressed.near = spill(el, e.clientX, e.clientY);
    return;
  }
  if (e.pointerType !== "mouse") return;
  const el = surfaceOf(e.target);
  if (el !== hovered && hovered) dim(hovered);
  hovered = el;
  if (el) light(el, e.clientX, e.clientY, HOVER.o, HOVER.r, IN);
}

function release() {
  if (!pressed) return;
  const { el, near } = pressed;
  pressed = null;
  near.forEach(dim);
  if (el !== hovered) return dim(el);
  // still under the mouse: settle back to the hover light
  el.style.setProperty("--lg-lt", OUT);
  el.style.setProperty("--lg-lr", `${HOVER.r}px`);
  el.style.setProperty("--lg-lo", String(HOVER.o));
}

function onUp(e: PointerEvent) {
  if (pressed && e.pointerId === pressed.id) release();
}

function onLeave() {
  if (hovered) dim(hovered);
  hovered = null;
}

let installed = false;
const opt: AddEventListenerOptions = { capture: true, passive: true };

/** Turn on the touch light for every glass surface on the page (safe to call many times). */
export function installGlassLight() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("pointerdown", onDown, opt);
  window.addEventListener("pointermove", onMove, opt);
  window.addEventListener("pointerup", onUp, opt);
  window.addEventListener("pointercancel", onUp, opt);
  document.documentElement.addEventListener("pointerleave", onLeave);
}

/** Turn the touch light off again. */
export function uninstallGlassLight() {
  if (!installed) return;
  installed = false;
  window.removeEventListener("pointerdown", onDown, opt);
  window.removeEventListener("pointermove", onMove, opt);
  window.removeEventListener("pointerup", onUp, opt);
  window.removeEventListener("pointercancel", onUp, opt);
  document.documentElement.removeEventListener("pointerleave", onLeave);
}
