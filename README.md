<div align="center">

# react-native-liquidglass

**Apple-style Liquid Glass for React Native: real refraction, drawn natively.**

[![npm](https://img.shields.io/npm/v/@minalranjit/react-native-liquidglass)](https://www.npmjs.com/package/@minalranjit/react-native-liquidglass)
![platform](https://img.shields.io/badge/platform-iOS%20%7C%20Android-lightgrey)
![react-native](https://img.shields.io/badge/react--native-%E2%89%A50.78-61dafb)
![new architecture](https://img.shields.io/badge/New%20Architecture-required-blue)
![expo](https://img.shields.io/badge/Expo-dev%20build-000020)
![license](https://img.shields.io/badge/license-MIT-green)

<img src="docs/images/screen-home.png" width="200" alt="Today: glass cards and tab bar over the sky" />
<img src="docs/images/screen-cities.png" width="200" alt="Saved cities on glass cards" />
<img src="docs/images/screen-forecast.png" width="200" alt="A glass bottom sheet with one day's forecast" />

**[📱 Try the example app on Android (APK)](https://drive.google.com/file/d/1yklydniH-Vv_Ox5etZbyT2AKM7b8eRVg/view?usp=sharing)**

</div>

Glass cards, buttons, switches, menus, bottom sheets and a liquid tab bar. Each one is a drop-in replacement for a `View`.

- **iOS 26+** uses Apple's own Liquid Glass. Older iOS gets a system blur.
- **Android 13+** draws a real lens that bends the page behind it. Older Android gets a blur or a frosted fill.
- **Smooth:** animations run natively, not through React renders.

---

## Before you start

You need:

- **React Native 0.78 or newer**, with the **New Architecture** turned on (the default since 0.76).
- **With Expo:** SDK 53 or newer and a **development build**. It does not run in Expo Go, because it has native code.

## 1. Install

**Expo**

```sh
npx expo install @minalranjit/react-native-liquidglass react-native-nitro-modules
npx expo run:android      # or: npx expo run:ios
```

**Bare React Native**

```sh
npm install @minalranjit/react-native-liquidglass react-native-nitro-modules
cd ios && pod install && cd ..
npx react-native run-android      # or: run-ios
```

Rebuild the app after installing. A plain JavaScript reload is not enough.

## 2. Your first glass

Glass needs two things to work:

1. **`<GlassProvider>`** around your app.
2. **`<GlassBackdrop>`** around the content you want the glass to bend (your page). Put the glass **next to** the backdrop, not inside it.

```tsx
import { ScrollView, StyleSheet, View } from 'react-native'
import { GlassBackdrop, GlassButton, GlassCard, GlassProvider, GlassText } from '@minalranjit/react-native-liquidglass'

export default function App() {
  return (
    <GlassProvider>
      <View style={{ flex: 1 }}>
        {/* 1. the page: what the glass looks through */}
        <GlassBackdrop style={[StyleSheet.absoluteFill, { backgroundColor: '#4A90E2' }]}>
          <ScrollView>{/* your content */}</ScrollView>
        </GlassBackdrop>

        {/* 2. the glass: beside the backdrop, floating over it */}
        <GlassCard title="Hello" style={{ position: 'absolute', bottom: 40, left: 16, right: 16 }}>
          <GlassText>This card bends the page behind it.</GlassText>
          <GlassButton title="Tap me" variant="prominent" onPress={() => {}} />
        </GlassCard>
      </View>
    </GlassProvider>
  )
}
```

That's it. Run the app and the card shows the page through glass.

> **Why "next to, not inside"?** On Android the glass draws the backdrop through a lens, and glass can't draw a view it is part of. On iOS the backdrop is a plain `View`, so the same code works on both.

## 3. Components

| Component | Use it for | Example |
| --- | --- | --- |
| `Glass` | Any glass surface, like a `View` | `<Glass radius={20}>…</Glass>` |
| `GlassCard` | A card with an optional title and footer | `<GlassCard title="Hi">…</GlassCard>` |
| `GlassButton` | A button | `<GlassButton title="Go" onPress={go} />` |
| `GlassSwitch` | An on/off switch | `<GlassSwitch value={on} onValueChange={setOn} />` |
| `GlassMenu` | A button that grows into a menu | see [below](#a-menu) |
| `GlassBottomSheet` | A sheet that slides up | see [below](#a-bottom-sheet) |
| `GlassNavigationTabBar` | The liquid tab bar, for Expo Router or React Navigation | see [below](#a-glass-tab-bar) |
| `GlassText` | Text that turns dark on light glass and white on dark glass | `<GlassText>Hi</GlassText>` |

Every component takes the usual `View` props (`style`, `onLayout`, …). To turn a card into glass, change `<View style={s.card}>` to `<GlassCard style={s.card}>`.

**All props and options are in the [API reference](docs/API.md).**

## Recipes

### Change the look

```tsx
<Glass radius={24} tint="#FF9F0A" tintAmount={0.3} intensity={30} style={{ padding: 16 }}>
  <GlassText>Orange glass, less blur</GlassText>
</Glass>
```

- `variant="clear"` for glass over photos, `variant="prominent"` for a coloured button.
- `adaptive` makes labels switch between dark and white to match what's under the glass (Android).

### A menu

```tsx
<GlassMenu
  label="More options"
  trigger={<GlassText>⋯</GlassText>}
  items={[
    { label: 'Share', onPress: share },
    { label: 'Delete', danger: true, onPress: remove },
  ]}
/>
```

Tap a row, or press and slide your finger through the rows and let go on one.

### A bottom sheet

```tsx
const [open, setOpen] = useState(false)
const insets = useSafeAreaInsets() // from react-native-safe-area-context

<GlassButton title="Show details" onPress={() => setOpen(true)} />

<GlassBottomSheet open={open} onOpenChange={setOpen} topInset={insets.top} bottomInset={insets.bottom}>
  <GlassText>Details</GlassText>
</GlassBottomSheet>
```

It opens at half height. Drag it up for full height, or down to close. For a long list inside, use `GlassBottomSheetScrollView`.

### A glass tab bar

With **Expo Router**, in `app/(tabs)/_layout.tsx`:

```tsx
import { Tabs } from 'expo-router'
import { GlassNavigationTabBar } from '@minalranjit/react-native-liquidglass'

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <GlassNavigationTabBar {...props} backdropId={(route) => `page-${route}`} />}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  )
}
```

With **React Navigation**, pass the same `tabBar` to `<Tab.Navigator>`.

Each screen gets its own backdrop, named `page-` plus the route name, and scrolling pulls the search button away from the tabs:

```tsx
import { GlassBackdrop, GlassProvider, useGlassTabBarScroll } from '@minalranjit/react-native-liquidglass'

export default function HomeScreen() {
  const onScroll = useGlassTabBarScroll()
  return (
    <GlassProvider backdropId="page-index">
      <GlassBackdrop style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
        <ScrollView onScroll={onScroll} scrollEventThrottle={16}>…</ScrollView>
      </GlassBackdrop>
    </GlassProvider>
  )
}
```

Icons, search and the rest: [API reference](docs/API.md#tab-bar-with-expo-router--react-navigation).

### Your own colours

```tsx
<GlassProvider theme={{ accent: '#FF2D55' }}>
  <App />
</GlassProvider>
```

See [Theming](docs/API.md#theming) for every colour.

## Something wrong?

| Problem | Fix |
| --- | --- |
| Android glass looks like a flat grey fill | The glass can't find a backdrop. Wrap the page in `<GlassBackdrop>`, keep the glass outside it, and give the backdrop a `backgroundColor`. |
| Glass is invisible on a white page | There is nothing to bend. Give it a `tint`, e.g. `tint="#8E8E93" tintAmount={0.2}`. |
| Crash, or the native module isn't found | Rebuild the app (`npx expo run:android`). It does not work in Expo Go. |
| Tab bar doesn't react to scrolling | Add `onScroll={useGlassTabBarScroll()}` and `scrollEventThrottle={16}` to the screen's `ScrollView`. |
| A sheet's top hides under the status bar | Pass `topInset={insets.top}` from `useSafeAreaInsets()`. |
| Animations feel slow | Debug builds are slower. Check smoothness in a release build. |

More detail: [Android: GlassBackdrop](docs/API.md#android-glassbackdrop) · [How it's drawn](docs/API.md#how-its-drawn) · [Performance](docs/API.md#performance).

## Gallery

<table>
  <tr>
    <td align="center"><img src="docs/images/screen-home.png" width="220" /><br /><sub><b>Cards and tab bar</b> over the sky</sub></td>
    <td align="center"><img src="docs/images/screen-detached.png" width="220" /><br /><sub><b>Scrolled</b>: search pulls away from the tabs</sub></td>
    <td align="center"><img src="docs/images/screen-lifted.png" width="220" /><br /><sub><b>Press and hold</b> a tab: the bubble becomes a lens</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/screen-menu.png" width="220" /><br /><sub><b>GlassMenu</b>: the ⋯ grows into a panel</sub></td>
    <td align="center"><img src="docs/images/screen-search.png" width="220" /><br /><sub><b>Search</b> stays above the keyboard</sub></td>
    <td align="center"><img src="docs/images/screen-settings.png" width="220" /><br /><sub><b>GlassBottomSheet</b> with <b>GlassSwitch</b>es</sub></td>
  </tr>
</table>

<details>
<summary><b>Close-ups</b></summary>

| | |
| --- | --- |
| **The lens.** The lifted bubble bends the tab under it, splitting colour at its rim. | <img src="docs/images/zoom-lens.png" width="420" /> |
| **One capsule.** Tabs and search share one piece of glass. | <img src="docs/images/zoom-tabbar-merged.png" width="520" /> |
| **Pulled apart.** After a scroll, search becomes its own drop. | <img src="docs/images/zoom-tabbar-detached.png" width="520" /> |
| **Lifted.** Drag the lens across the tabs and let go on one. | <img src="docs/images/zoom-tabbar-lifted.png" width="520" /> |
| **Search.** The bar shrinks to a circle showing the current tab. | <img src="docs/images/zoom-tabbar-search.png" width="520" /> |
| **Menu.** Off-white glass, readable on any page. | <img src="docs/images/zoom-menu.png" width="340" /> |
| **Bottom sheet.** Its own surface colour keeps text readable. | <img src="docs/images/zoom-day.png" width="420" /> |
| **⋯ button.** Its dots follow what's under it. | <img src="docs/images/zoom-more-button.png" width="120" /> |
| **Switch.** The knob turns to clear glass while you press it. | <img src="docs/images/zoom-switch.png" width="110" /> |

</details>

Screenshots: a realme phone on Android 13, running the example app.

## Example app

[`example/`](example) is **Liquid Weather**, a small weather app that uses every component. It gets live forecasts from [Open-Meteo](https://open-meteo.com) (free, no API key, needs internet).

**Just want to try it?** [Download the Android APK](https://drive.google.com/file/d/1yklydniH-Vv_Ox5etZbyT2AKM7b8eRVg/view?usp=sharing) and install it on your phone. You may need to allow installs from unknown sources. The glass lens needs Android 13 or newer.

**Or build it yourself:**

```sh
cd example
npm install
npx expo run:android      # or: npx expo run:ios
```

It starts empty: add a city with **Search** in the tab bar. Good files to read first:

- `example/src/ui/Page.tsx`: a page with its backdrop, title and scrolling.
- `example/src/screens/TodayScreen.tsx`: cards, a menu and a bottom sheet.
- `example/App.tsx`: the tab bar with React Navigation.

## Contributing

```sh
npm install
npm run typecheck
npm run specs       # only after editing src/specs/*.nitro.ts
```

Where things live:

| Folder | What's in it |
| --- | --- |
| `src/` | The TypeScript components, one per file. `Glass.tsx` is the base the others are built on. |
| `ios/` | The iOS glass (Swift). |
| `android/src/main/java/com/margelo/nitro/liquidglass/` | The Android glass (Kotlin). `GlassAndroidView.kt` holds the lens shader. |
| `nitrogen/generated/` | Generated native bindings. Committed; don't edit by hand. |

Code style: 2 spaces, single quotes, no semicolons (`.prettierrc`). Issues and pull requests are welcome.

## License

[MIT](LICENSE)
