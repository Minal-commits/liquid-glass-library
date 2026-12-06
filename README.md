<div align="center">

# react-native-liquidglass

**Apple-style Liquid Glass for React Native: real refraction, drawn natively.**

Glass that bends the page behind it, a tab bar whose search button pulls away like a drop of liquid,
menus that grow out of their button, and switches with a glass knob. Every component is a drop-in
`View`, fully themeable, and animated at 60 fps without per-frame React renders.

![platform](https://img.shields.io/badge/platform-iOS%20%7C%20Android-lightgrey)
![react-native](https://img.shields.io/badge/react--native-%E2%89%A50.78-61dafb)
![new architecture](https://img.shields.io/badge/New%20Architecture-required-blue)
![expo](https://img.shields.io/badge/Expo-dev%20build-000020)
![license](https://img.shields.io/badge/license-MIT-green)

<img src="docs/images/screen-home.png" width="200" alt="Home screen with glass tab bar" />
<img src="docs/images/screen-menu.png" width="200" alt="Glass menu open" />
<img src="docs/images/screen-search.png" width="200" alt="Search field above the keyboard" />

</div>

---

## Contents

- [Features](#features)
- [Gallery](#gallery)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Components](#components)
  - [Glass](#glass) · [GlassCard](#glasscard) · [GlassButton](#glassbutton) · [GlassSwitch](#glassswitch) · [GlassMenu](#glassmenu) · [GlassTabBar](#glasstabbar) · [GlassText](#glasstext)
- [Tab bar with Expo Router / React Navigation](#tab-bar-with-expo-router--react-navigation)
- [Theming](#theming)
- [App-wide glass settings](#app-wide-glass-settings)
- [Android: GlassBackdrop](#android-glassbackdrop)
- [How it's drawn](#how-its-drawn)
- [Performance](#performance)
- [Troubleshooting](#troubleshooting)
- [Example app](#example-app)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Real lens, not a blur.** On Android 13+ the page is drawn through an AGSL shader whose curved rim bends light with Snell's law, with a colour split at the edge and a specular highlight. iOS 26+ uses the system's own Liquid Glass.
- **Liquid tab bar.** Scroll down and search pulls away from the tabs like a drop: they stay joined by a stretching neck of glass that snaps, and the drop wobbles. Press and hold a tab and its bubble lifts into a lens you can drag.
- **Works as a navigator's tab bar.** A drop-in `tabBar` for Expo Router `<Tabs>` and React Navigation bottom tabs. The package doesn't depend on either library.
- **Adaptive colour.** Glass measures what's under it and switches its labels between dark and light.
- **Drop-in `View`s.** Every component takes every `View` prop. `<View style={s.card}>` becomes `<GlassCard style={s.card}>`.
- **Themeable everywhere.** One theme for colours, and options on every part of every component: sizes, springs, glass and styles.
- **60 fps.** Animations run on the native driver or through synchronous JSI calls. React never re-renders per frame.
- **Accessible.** Proper roles, states and actions on tabs, menus, menu items and switches.
- **TypeScript first.** Every prop is typed and documented.

## Gallery

### Screens

<table>
  <tr>
    <td align="center"><img src="docs/images/screen-home.png" width="220" /><br /><sub><b>Home</b>: tabs and search as one capsule</sub></td>
    <td align="center"><img src="docs/images/screen-detached.png" width="220" /><br /><sub><b>Scrolled</b>: search has pulled away</sub></td>
    <td align="center"><img src="docs/images/screen-lifted.png" width="220" /><br /><sub><b>Press and hold</b>: the bubble lifts into a lens</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/screen-menu.png" width="220" /><br /><sub><b>GlassMenu</b>: the ⋯ grows into an off-white panel</sub></td>
    <td align="center"><img src="docs/images/screen-search.png" width="220" /><br /><sub><b>Search</b>: the bar becomes a circle, the field stays above the keyboard</sub></td>
    <td align="center"><img src="docs/images/screen-bottom.png" width="220" /><br /><sub><b>Plain page</b>: a grey tint keeps the bar visible</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/screen-browse.png" width="220" /><br /><sub><b>Browse</b>: glass over photos</sub></td>
    <td align="center"><img src="docs/images/screen-library.png" width="220" /><br /><sub><b>Library</b>: lists and grids</sub></td>
    <td></td>
  </tr>
</table>

### Up close

| | |
| --- | --- |
| **The lens.** The lifted bubble bends the tab under it, splitting colour at its rim. | <img src="docs/images/zoom-lens.png" width="420" /> |
| **One capsule.** Tabs and search share one piece of glass. | <img src="docs/images/zoom-tabbar-merged.png" width="520" /> |
| **Pulled apart.** After a scroll, search becomes its own drop. | <img src="docs/images/zoom-tabbar-detached.png" width="520" /> |
| **Lifted.** Drag the lens across the tabs and let go on one. | <img src="docs/images/zoom-tabbar-lifted.png" width="520" /> |
| **Search.** The bar shrinks to a circle showing the current tab. | <img src="docs/images/zoom-tabbar-search.png" width="520" /> |
| **Contrast.** Over a plain light page the bar takes a soft grey tint. | <img src="docs/images/zoom-tabbar-contrast.png" width="520" /> |
| **Menu.** Off-white glass, readable on any page. Slide your finger through the rows. | <img src="docs/images/zoom-menu.png" width="340" /> |
| **⋯ button.** Glass with a light grey tint. Its dots turn white over dark photos. | <img src="docs/images/zoom-more-button.png" width="140" /> |
| **Switch.** The knob turns to clear glass while you press it. | <img src="docs/images/zoom-switch.png" width="170" /> |

> Screenshots are from a realme phone on Android 13, running the [example app](#example-app).

## Requirements

| | Minimum |
| --- | --- |
| React Native | 0.78, **New Architecture** |
| react-native-nitro-modules | 0.37 |
| iOS | 15.1 (Liquid Glass on iOS 26+, when built with the iOS 26 SDK) |
| Android | 7.0 (API 24). The lens needs Android 13 (API 33) |
| Expo | SDK 53+ with a **development build** (not Expo Go) |

## Installation

```sh
npm install @minalranjit/react-native-liquidglass react-native-nitro-modules
# or
yarn add @minalranjit/react-native-liquidglass react-native-nitro-modules
```

**Bare React Native**

```sh
cd ios && pod install
```

**Expo** (native code, so a development build is needed)

```sh
npx expo install @minalranjit/react-native-liquidglass react-native-nitro-modules
npx expo prebuild
npx expo run:android   # or run:ios
```

## Quick start

Put what the glass sits on inside a `<GlassBackdrop>`, and draw the glass **next to it**, not inside it:

```tsx
import { StyleSheet, ScrollView, Image, View } from 'react-native'
import { GlassBackdrop, GlassButton, GlassCard, GlassProvider, GlassText } from '@minalranjit/react-native-liquidglass'

export default function App() {
  return (
    <GlassProvider>
      <View style={{ flex: 1 }}>
        {/* what the glass bends */}
        <GlassBackdrop style={StyleSheet.absoluteFill}>
          <ScrollView>
            <Image source={{ uri: 'https://…' }} style={{ height: 600 }} />
          </ScrollView>
        </GlassBackdrop>

        {/* the glass, drawn above it */}
        <GlassCard title="Now playing" subtitle="Golden Hour" style={{ position: 'absolute', bottom: 40, left: 16, right: 16 }}>
          <GlassText>Bends what's behind it.</GlassText>
          <GlassButton title="Play" variant="prominent" onPress={() => {}} />
        </GlassCard>
      </View>
    </GlassProvider>
  )
}
```

## Components

| Component | What it is |
| --- | --- |
| [`Glass`](#glass) | The base surface. Takes every `View` prop. |
| [`GlassCard`](#glasscard) | A glass `View` with optional title, subtitle, accessory and footer. |
| [`GlassButton`](#glassbutton) | Capsule or round button: `regular`, `clear` or `prominent`. |
| [`GlassSwitch`](#glassswitch) | A switch whose knob turns to glass under the finger. Drag it or tap it. |
| [`GlassMenu`](#glassmenu) | A button that morphs into a menu. Press, slide and release to choose. |
| `GlassMorph`, `GlassMenuList` | The two halves of `GlassMenu`, for custom panels. |
| [`GlassTabBar`](#glasstabbar) | The liquid tab bar, navigator-agnostic. |
| `GlassNavigationTabBar` | `GlassTabBar` as an Expo Router / React Navigation `tabBar`. |
| [`GlassText`](#glasstext) | Text that is dark on light glass and white on dark glass. |
| `GlassProvider`, `GlassBackdrop` | Theme and options, and the view Android bends. |
| `NativeGlassView` | The raw Nitro view, for custom compositions. |

### Glass

```tsx
<Glass radius={24} intensity={30} tint="#ff9f0a" tintAmount={0.2} adaptive style={{ padding: 16 }}>
  <GlassText>Anything</GlassText>
</Glass>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `variant` | `'regular' \| 'clear' \| 'prominent'` | `'regular'` | `clear` is for glass over photos. `prominent` is tinted with the theme's accent. |
| `tint` | `string` | | A colour for the glass. |
| `tintAmount` | `number` | `0.28` (prominent `0.88`) | How strongly `tint` shows, 0–1. |
| `radius` | `number` | `style.borderRadius`, else a capsule | Corner radius. |
| `intensity` | `number` | `40` (clear `14`) | Blur strength, 0–100. |
| `highlight` | `number` | `0.9` | Rim light, 0–1.5. |
| `bezel` | `number` | `min(radius, 16)` | Width of the curved rim that bends light (Android 13+). |
| `thickness` | `number` | `bezel × 1.2` | How much the rim bends. `0` is flat. |
| `ior` | `number` | `1.5` | Index of refraction. |
| `dispersion` | `number` | `0.05` | Colour split at the rim, 0–0.3. |
| `tone` | `'light' \| 'dark' \| 'auto'` | `'auto'` | What's behind the glass. It picks the label colour. |
| `adaptive` | `boolean` | `false` | Measure what's under the glass and switch labels to match (Android). |
| `onToneChange` | `(tone) => void` | | Called when the measured tone changes. |
| `interactive` | `boolean` | `true` when pressable | Swells under the finger. |
| `touchLight` | `boolean` | `true` | A glow under the finger. |
| `systemGlass` | `boolean` | `true` | Use the system Liquid Glass on iOS 26+. |
| `backdropId` | `string` | the provider's | Bend another view instead, e.g. glass over glass. |
| `glassRef` | `(glass) => void` | | The native object, e.g. for `setShape()`. |
| `onPress`, `onLongPress`, `onPressIn`, `onPressOut`, `disabled` | | | Makes it pressable. |

Plus every `View` prop. A `ref` points at the underlying View.

### GlassCard

```tsx
// before
<View style={styles.card}>{children}</View>
// after: same props, same layout, now glass
<GlassCard style={styles.card}>{children}</GlassCard>

<GlassCard
  title="Connections"
  subtitle="Two switches"
  accessory={<GlassSwitch value={on} onValueChange={setOn} />}
  footer="Updated just now"
  onPress={openDetails}
>
  <GlassText>Body</GlassText>
</GlassCard>
```

| Prop | Default | Description |
| --- | --- | --- |
| `title`, `subtitle` | | String or node. |
| `accessory` | | Anything to the right of the title. |
| `footer` | | Drawn after a hairline. |
| `radius` | `24` | |
| `padding` | `16` | Overridden by `padding` in `style`. |
| `gap` | `12` | Space between header, body and footer. |
| `titleStyle`, `subtitleStyle`, `headerStyle`, `contentStyle`, `footerStyle` | | Style each part. |

Plus every [`Glass`](#glass) prop.

### GlassButton

```tsx
<GlassButton title="Done" variant="prominent" onPress={save} />
<GlassButton round icon={<PlusIcon />} accessibilityLabel="Add" onPress={add} />
<GlassButton title="Next" icon={<Arrow />} iconPosition="right" size={{ height: 50, fontSize: 17 }} block />
```

| Prop | Default | Description |
| --- | --- | --- |
| `size` | `'md'` | `'sm'` (32), `'md'` (44), `'lg'` (56), or `{ height, paddingHorizontal?, fontSize?, gap? }`. |
| `title` | | The label. Or pass children. |
| `icon`, `iconPosition` | `'left'` | An icon beside the label. |
| `round` | `false` | A circle, for an icon on its own. |
| `block` | `false` | Stretch to the container's width. |
| `color`, `titleStyle` | adaptive | The label's colour and style. |
| `interactive` | `true` | Swell under the finger. |

Plus every [`Glass`](#glass) prop.

### GlassSwitch

```tsx
<GlassSwitch value={wifi} onValueChange={setWifi} />
<GlassSwitch value={on} onValueChange={setOn} size="mac" onColor="#FF9F0A" knobGlass={{ dispersion: 0.12 }} />
```

| Prop | Default | Description |
| --- | --- | --- |
| `value`, `onValueChange`, `disabled` | | |
| `size` | `'ios'` | `'ios'` (51×31), `'mac'` (44×26), or `{ width, height, knob }`. |
| `onColor`, `offColor` | theme `switchOn` / `switchOff` | Track colours. |
| `knobColor` | `'#fff'` | The knob at rest. |
| `pressScale` | `{ x: 1.5, y: 1.3 }` | How the knob grows while pressed. |
| `knobGlass` | | The pressed knob's glass ([look options](#look-options)). |
| `spring` | `{ speed: 18, bounciness: 6 }` | How the knob slides. |

### GlassMenu

The button doesn't open a menu, it **becomes** one. Press and slide through the rows: the highlight follows your finger, and releasing chooses the row under it.

```tsx
<GlassMenu
  label="More"
  trigger={<MoreIcon />}
  button={44}
  items={[
    { label: 'Share', icon: ({ color }) => <ShareIcon color={color} />, onPress: share },
    { label: 'Favourite', checked: true },
    { label: 'Delete', danger: true, onPress: remove },
  ]}
  onSelect={(index, item) => {}}
/>
```

| Prop | Default | Description |
| --- | --- | --- |
| `items` | | `{ label, icon?, danger?, color?, checked?, disabled?, onPress?, key? }[]`. `icon` can be `({ color }) => node`. |
| `onSelect` | | `(index, item) => void` |
| `trigger`, `label` | | What the button shows, and its accessible name. |
| `button` | `40` | A circle size, or `{ w, h, r }`. |
| `tint`, `tintAmount`, `adaptive`, `buttonGlass` | | The closed button's glass. |
| `width`, `radius` | `214`, button radius + 4 | The open panel. |
| `surface`, `surfaceAmount` | theme off-white | The panel's colour. `false` gives clear, adaptive glass. |
| `panelGlass`, `panelStyle` | | Anything else about the panel. |
| `anchor`, `offset` | `'right'`, `0` | The corner it grows from, and a vertical gap. |
| `backdropColor` | | Dim the page while open, e.g. `'rgba(0,0,0,0.15)'`. |
| `openSpring`, `closeSpring` | | `{ speed, bounciness }`. |
| `itemHeight`, `padding` | `42`, `6` | Rows. |
| `itemStyle`, `labelStyle` | | Style each row. |
| `highlightColor`, `highlightRadius`, `pressScale` | | The pill under the finger. |
| `checks` | `false` | Leave room for ticks (radio-style options). |
| `renderItem` | | `({ item, index, highlighted, color }) => node`, to draw rows yourself. |
| `closeOnSelect` | `true` | |
| `open`, `onOpenChange` | | Controlled mode. |

### GlassTabBar

A navigator-agnostic tab bar. For a navigator, see [the next section](#tab-bar-with-expo-router--react-navigation).

```tsx
const [tab, setTab] = useState(0)

<GlassTabBar
  items={[
    { key: 'home', label: 'Home', icon: ({ color, size }) => <HomeIcon color={color} size={size} /> },
    { key: 'browse', label: 'Browse', icon: ({ color, size }) => <GridIcon color={color} size={size} /> },
  ]}
  index={tab}
  onSelect={setTab}
  bottom={insets.bottom}
  search={{ placeholder: 'Artists, songs, playlists', onSubmit: runSearch }}
/>
```

| Prop | Default | Description |
| --- | --- | --- |
| `items` | | `{ key, label, icon?: ({ focused, color, size }) => node, accessibilityLabel? }[]` |
| `index`, `onSelect`, `onLongPress` | | |
| `search` | `{}` | `{ label, placeholder, icon, onOpen, onClose, onChangeText, onSubmit, closeOnSubmit, inputProps, renderField }`, or `false` for tabs only. |
| `accessory` | | `{ icon, label?, onPress }`: your own button in search's place. |
| `detach` | `'scroll'` | When the drop pulls away: `'scroll'`, `'always'` or `'never'`. |
| `collapsed` | | Controls the drop yourself; overrides `detach`. |
| `height`, `gap`, `inset`, `bottom`, `bottomOffset` | `64`, `12`, `16`, `0`, `10` | Layout. |
| `labels`, `iconSize`, `labelStyle`, `style` | `true`, `24` | |
| `activeColor`, `inactiveColor` | theme accent, adaptive | |
| `adaptive` | `true` | Labels follow the page under the bar. |
| `glass` | | The bar's glass ([look options](#look-options)). |
| `contrast` | `{ tint: '#8E8E93', amount: 0.16 }` | A grey tint over light pages so the bar never vanishes. `false` turns it off. |
| `backdropId` | the provider's | The page the bar bends. |
| `bubble` | `{}` | `{ tint: { light, dark }, tintAmount, rest, lifted, holdDelay: 220, stretch: true, inset: 5 }`, or `false`. |
| `liquid` | | `{ join: 7, viscosity: 0.07, maxJoin: 70, wobble: 0.1 }`: how the drop joins, stretches and wobbles. |
| `springs` | | `{ split, search, bubble, drag, lift }`, each `{ stiffness, damping }`. |
| `keyboardAvoiding`, `keyboardSpacing` | `true`, `10` | Keep the search field above the keyboard. |

**Driving the drop.** `useGlassTabBarScroll()` returns an `onScroll` handler for any screen. `setGlassTabBarCollapsed(bool)` and `useGlassTabBarCollapsed()` control and read the drop by hand.

**Icons.** Every icon slot is a function of `{ color, size, focused }`, so any icon library works: `@expo/vector-icons`, `lucide-react-native`, SVGs or images. The default search icon is drawn with views, so the package needs no icon library.

### GlassText

```tsx
<GlassText style={{ fontSize: 17 }}>Dark on light glass, white on dark glass</GlassText>
```

`useGlassLabelColor()` and `useGlassTone()` give the same colour and tone to your own components, e.g. icons.

### Look options

`buttonGlass`, `panelGlass`, `knobGlass`, the tab bar's `glass`, and the bubble's `rest` / `lifted` take any of:
`variant`, `tint`, `tintAmount`, `highlight`, `intensity`, `tone`, `touchLight`, `systemGlass`, `bezel`, `thickness`, `ior`, `dispersion`, `adaptive`, `backdropId`.

## Tab bar with Expo Router / React Navigation

`GlassNavigationTabBar` is a drop-in `tabBar`. Titles, `tabBarLabel`, `tabBarIcon`, `tabBarAccessibilityLabel`, the `tabPress` / `tabLongPress` events and `preventDefault` behave as they do with the default bar.

**Expo Router**: `app/(tabs)/_layout.tsx`

```tsx
import { Tabs } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { GlassNavigationTabBar } from '@minalranjit/react-native-liquidglass'

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <GlassNavigationTabBar
          {...props}
          backdropId={(route) => `page-${route}`}
          search={{ placeholder: 'Search', onSubmit: (q) => console.log(q) }}
        />
      )}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="browse"
        options={{ title: 'Browse', tabBarIcon: ({ color, size }) => <Ionicons name="grid" color={color} size={size} /> }}
      />
    </Tabs>
  )
}
```

**React Navigation**

```tsx
const Tab = createBottomTabNavigator()

<Tab.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <GlassNavigationTabBar {...props} />}>
  <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarIcon: … }} />
</Tab.Navigator>
```

**Each screen** gets its own backdrop and pulls the drop away on scroll:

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

`GlassNavigationTabBar` takes every `GlassTabBar` option, plus:

| Prop | Default | Description |
| --- | --- | --- |
| `backdropId` | the provider's | A fixed id, or `(routeName) => id` for one backdrop per screen. |
| `resetOnTabChange` | `true` | Melt the drop back in when the tab changes. |

## Theming

```tsx
<GlassProvider theme={{ accent: '#FF2D55', surface: '#FFF8F0', surfaceAmount: 0.7 }}>
  <App />
</GlassProvider>
```

| Key | Default | Used by |
| --- | --- | --- |
| `accent` | `#0A84FF` | Prominent glass, the selected tab. |
| `danger` | `#FF453A` | Destructive menu rows. |
| `labelOnLight` | `#1c1c1e` | Labels on glass over light content. |
| `labelOnDark` | `#ffffff` | Labels on glass over dark content. |
| `surface` | `#F7F7F5` | Menu panels: off-white, so they read on any page. |
| `surfaceAmount` | `0.62` | How strongly `surface` shows. |
| `switchOn`, `switchOff` | system green, translucent grey | `GlassSwitch` tracks. |

Providers nest. A screen's `<GlassProvider backdropId="…">` keeps the app's theme. `useGlassTheme()` reads it.

## App-wide glass settings

Multipliers on every surface's look, changeable at runtime (e.g. from a settings screen):

```ts
import { setGlassSettings, useGlassSettings, resetGlassSettings } from '@minalranjit/react-native-liquidglass'

setGlassSettings({ frost: 1.5, shine: 0.8, thickness: 1.4 })
```

| Setting | Default | Effect |
| --- | --- | --- |
| `thickness` | `1` | × how much rims bend (Android 13+) |
| `edge` | `1` | × rim width |
| `bend` | `1.5` | Index of refraction |
| `rainbow` | `1` | × colour split at the rim |
| `vivid` | `1` | × saturation behind the glass |
| `frost` | `1` | × blur |
| `shine` | `1` | × rim light |
| `shade` | `0` | 0–0.6, darkens what's behind |
| `tint`, `tintAmount` | `#ffffff`, `0` | A colour for all glass |
| `light` | `1` | × touch light |

Nothing is saved. Use `subscribeGlassSettings()` to persist them with AsyncStorage or MMKV.

## Android: GlassBackdrop

Android glass bends one specific view on the GPU: the nearest `<GlassBackdrop>`. Rules:

1. Put your content **inside** `<GlassBackdrop>`.
2. Put the glass **beside** it, not inside it. Glass can't bend the view it's part of.
3. Give the backdrop an opaque `backgroundColor`. A transparent one makes glass look grey.
4. With several screens mounted at once (tabs, stacks), give each its own `<GlassProvider backdropId="…">`.
5. Glass over glass (like the tab bar's bubble) sets `backdropId` to the `nativeID` of the glass underneath.

On iOS, `GlassBackdrop` is a plain `View`: the system blurs whatever is behind the glass.

## How it's drawn

| Platform | What draws the glass |
| --- | --- |
| iOS 26+ | The system's Liquid Glass (`UIGlassEffect`): refraction, adaptive tint, interactive glass. |
| iOS 15–25 | A system blur material, plus tint, sheen, rim light and touch light as Core Animation layers. |
| Android 13+ | **A lens**: the backdrop drawn through an AGSL `RuntimeShader`. A squircle bezel refracts with Snell's law; there's a light blur, colour dispersion and a specular rim. Two capsules blend with a smooth minimum for liquid shapes. |
| Android 12 | A GPU blur (`RenderNode` + `RenderEffect`), plus tint, sheen, rim light and touch light. |
| Android 7–11 | A frosted fill, tint, rim light and touch light. |

## Performance

- **No per-frame React renders.** Press, switch, menu-highlight and morph animations run on the native driver.
- **The tab bar's simulation** runs only while something moves. Each frame is two synchronous JSI calls (`setShape`) plus native-driven transforms and opacity: no layout.
- **The adaptive tone** is a tiny `PixelCopy` probe (24×6 px), throttled and with hysteresis.
- **Idle when still.** Glass redraws only when its backdrop or position changes.
- **Touch light over JSI.** Touch coordinates go straight to the native view.
- **Release builds** are much smoother than debug builds. Judge frame rate on a release build.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Glass looks like a grey/frosted fill on Android | It can't find a backdrop. Wrap content in `<GlassBackdrop>`, keep the glass outside it, and check `backdropId`s match. |
| Glass is invisible on a white page | Clear glass with nothing to bend shows nothing. Give it a `tint` (the tab bar's `contrast` does this). |
| `Value is null, expected a number` | Update to the latest version. Optional native props are always sent as numbers. |
| Doesn't work in Expo Go | It has native code. Use a development build (`npx expo run:android`). |
| Tab bar doesn't pull away on scroll | Add `onScroll={useGlassTabBarScroll()}` and `scrollEventThrottle={16}` to the screen's scroll view. |
| Search field hidden by the keyboard | `keyboardAvoiding` is on by default. Make sure nothing else moves the bar. |

## Example app

[`example/`](example) is the music app in the screenshots: Expo, React Navigation bottom tabs, three pages, the glass tab bar, menus and switches.

```sh
cd example
npm install
npx expo run:android   # or run:ios
```

## Contributing

```sh
npm install
npm run specs       # regenerate nitrogen/ after editing src/specs/*.nitro.ts
npm run typecheck
```

- TypeScript: `src/`
- iOS: `ios/` (`GlassUIView.swift`, `HybridGlassView.swift`)
- Android: `android/src/main/java/com/margelo/nitro/liquidglass/` (`GlassAndroidView.kt` holds the AGSL lens)

The generated bindings in `nitrogen/generated/` are committed and published. Issues and pull requests are welcome.

## License

[MIT](LICENSE)
