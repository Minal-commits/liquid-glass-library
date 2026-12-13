import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Glass } from '@minalranjit/react-native-liquidglass'
import { space, springTo, type, useReducedMotion } from './theme'

/*
  A small glass message above the tab bar: "Removed London    Undo". One capsule, one line: the
  message on the left, the action as a text button on the right, both on the same baseline.
  It rises from the tab bar and leaves the way it came.
*/

type Toast = { message: string; action?: { label: string; onPress: () => void } }
type ShowToast = (toast: Toast) => void

const Ctx = createContext<ShowToast>(() => {})

/** Show a message: toast({ message, action? }). */
export const useToast = () => useContext(Ctx)

const HEIGHT = 52

/** `backdropId`: the page showing now, so the message bends it. */
export function ToastProvider({ children, backdropId }: { children: ReactNode; backdropId?: string }) {
  const insets = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const [toast, setToast] = useState<(Toast & { key: number }) | null>(null)
  const shown = useRef(new Animated.Value(0)).current
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const hide = useCallback(() => {
    clearTimeout(timer.current)
    springTo(shown, 0, 0.3).start(({ finished }) => {
      if (finished) setToast(null)
    })
  }, [shown])

  const show = useCallback<ShowToast>(
    (t) => {
      clearTimeout(timer.current)
      setToast({ ...t, key: Date.now() })
      springTo(shown, 1).start() // from wherever it is now: a second toast doesn't jump
      timer.current = setTimeout(hide, t.action ? 5000 : 2600) // time to reach Undo
    },
    [shown, hide]
  )
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <Ctx.Provider value={show}>
      {children}
      {toast && (
        <View pointerEvents="box-none" style={[s.wrap, { bottom: insets.bottom + 64 + 10 + space.gap }]}>
          <Animated.View
            style={{
              opacity: shown,
              transform: reduced
                ? []
                : [
                    { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
                    { scale: shown.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
                  ],
            }}
          >
            <Glass
              backdropId={backdropId}
              tint="#1c1c1e"
              tintAmount={0.6}
              tone="dark"
              radius={HEIGHT / 2}
              style={s.toast}
              accessibilityLiveRegion="polite"
            >
              <Text style={s.message} numberOfLines={1}>
                {toast.message}
              </Text>
              {toast.action && (
                <Pressable
                  onPress={() => {
                    toast.action?.onPress()
                    hide()
                  }}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={toast.action.label}
                  style={({ pressed }) => [s.action, pressed && { opacity: 0.5 }]}
                >
                  <Text style={s.actionText}>{toast.action.label}</Text>
                </Pressable>
              )}
            </Glass>
          </Animated.View>
        </View>
      )}
    </Ctx.Provider>
  )
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: space.edge, right: space.edge, alignItems: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', height: HEIGHT, paddingHorizontal: 20, gap: 20, maxWidth: '100%' },
  message: { ...type.subhead, fontWeight: '600', color: '#fff', flexShrink: 1 },
  action: { height: HEIGHT, justifyContent: 'center' },
  // the dark-mode system blue: readable on the dark capsule whatever the page's accent is
  actionText: { ...type.subhead, fontWeight: '700', color: '#409CFF' },
})
