import { AccessibilityInfo, Animated, type TextStyle } from 'react-native'
import { useEffect, useState } from 'react'

/*
  The app's design tokens, after Apple's HIG:
    - one type scale: weight, size and leading together; tracking per size (tight on big text,
      a little open on small text), never one value for all;
    - one spacing scale on a 4-point grid;
    - springs with no bounce for anything that wasn't thrown (damping ratio 1, response ~0.35 s).
*/

/** Screen edges to content, between cards, inside cards. */
export const space = { edge: 16, gap: 12, card: 16, row: 44 } as const

export const type = {
  hero: { fontSize: 96, lineHeight: 100, fontWeight: '200', letterSpacing: -3 },
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -0.7 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.35 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600', letterSpacing: -0.25 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400', letterSpacing: -0.2 },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '500', letterSpacing: -0.1 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '500', letterSpacing: 0 },
  /** Section labels on cards: small caps-style, a little open. */
  label: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>

/** Secondary text on glass: lighter, not grey (grey text dies on translucent surfaces). */
export const secondary = { opacity: 0.7 } as const

/** A critically damped spring (no overshoot) with Apple's "response" in seconds. */
export function springTo(value: Animated.Value, toValue: number, response = 0.35, dampingRatio = 1) {
  const stiffness = ((2 * Math.PI) / response) ** 2
  const damping = (4 * Math.PI * dampingRatio) / response
  return Animated.spring(value, { toValue, stiffness, damping, mass: 1, useNativeDriver: true })
}

/** Whether the user asked for less motion (Settings → Accessibility). */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced)
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
    return () => sub.remove()
  }, [])
  return reduced
}
