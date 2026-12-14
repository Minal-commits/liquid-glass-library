# API reference

Every component, prop and option of `@minalranjit/react-native-liquidglass`. New here? Start with the [README](../README.md).

- [Components](#components): [Glass](#glass) · [GlassCard](#glasscard) · [GlassButton](#glassbutton) · [GlassSwitch](#glassswitch) · [GlassMenu](#glassmenu) · [GlassBottomSheet](#glassbottomsheet) · [GlassTabBar](#glasstabbar) · [GlassText](#glasstext) · [Look options](#look-options)
- [Tab bar with Expo Router / React Navigation](#tab-bar-with-expo-router--react-navigation)
- [Theming](#theming) · [App-wide glass settings](#app-wide-glass-settings) · [Android: GlassBackdrop](#android-glassbackdrop)
- [How it's drawn](#how-its-drawn) · [Performance](#performance)

## Components


Every component takes every `View` prop, so it can replace a `View` anywhere.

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
| `checks` | `false` | Show ticks before `checked` rows. The tick column only takes room while a row is ticked. |
| `renderItem` | | `({ item, index, highlighted, color }) => node`, to draw rows yourself. |
| `closeOnSelect` | `true` | |
| `open`, `onOpenChange` | | Controlled mode. |

### GlassBottomSheet

A sheet that slides up from the bottom, like iOS's. It rests at **detents**, snaps to the nearest one when you let go (following the flick), and closes when swiped down, tapped outside, or with the back button. Below its top detent it floats as clear glass, inset from the screen's edges; dragged to the top it reaches the edges and fills in, as on iOS 26.

```tsx
const [open, setOpen] = useState(false)
const insets = useSafeAreaInsets()

<GlassButton title="Show details" onPress={() => setOpen(true)} />

<GlassBottomSheet open={open} onOpenChange={setOpen} detents={['medium', 'large']} topInset={insets.top} bottomInset={insets.bottom}>
  <GlassText>Details</GlassText>
  <GlassBottomSheetScrollView>{/* a long list */}</GlassBottomSheetScrollView>
</GlassBottomSheet>
```

Use `GlassBottomSheetScrollView` for scrolling content: the list scrolls until it reaches the top, and then dragging down moves the sheet.

| Prop | Default | Description |
| --- | --- | --- |
| `open`, `onOpenChange` | | Shown or not, and the sheet asking to close. |
| `detents` | `['medium', 'large']` | Where it rests, smallest first: `'medium'`, `'large'`, a fraction of the screen (`0.3`) or points (`320`). |
| `initialDetent`, `onDetentChange` | `0` | The detent it opens at, and a callback when it settles at another. |
| `grabber` | `true` | The handle at the top. Dragging it always moves the sheet (even over a scrolled list); tapping it steps to the next detent. |
| `handleHeight`, `handleStyle`, `handleIndicatorStyle` | `28` | Size and style of the handle and its bar. |
| `renderHandle` | | `({ color }) => node`: draw the handle yourself; it keeps its gesture. |
| `enableHandlePanningGesture`, `enableContentPanningGesture` | `true`, `true` | Which parts drag the sheet. |
| `dismissible` | `true` | Swipe down, tap outside and back close it. |
| `undimmedDetent` | none | The largest detent that leaves the page undimmed. |
| `dimColor` | `'rgba(0,0,0,0.25)'` | |
| `modal` | `true` | `false` draws it in place (put it last in a full-screen view), so an undimmed page stays usable. |
| `floating`, `floatingInset` | `true`, `8` | Float inset from the edges below the top detent. |
| `radius` | `32` | Corner radius. |
| `surface` | theme `surface` | The sheet's colour. Labels (`GlassText`) pick dark or white from it, so they read over any page. `false` = clear glass whose labels follow what's under it (Android measures it). |
| `surfaceAmount` | theme `surfaceAmount` (`0.62`) | How strongly `surface` shows below the top detent; at the top it's opaque. |
| `glass` | | Anything else about its glass ([look options](#look-options)). |
| `topInset`, `bottomInset` | status bar, `0` | Pass your safe-area insets. |
| `keyboardAvoiding` | `true` | Rise above the keyboard. |
| `contentStyle`, `accessibilityLabel` | | |

A ref gives `snapTo(index)` and `dismiss()`.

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
  search={{ placeholder: 'Search', onSubmit: runSearch }}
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
| `height`, `gap`, `inset`, `bottom`, `bottomOffset` | `62`, `12`, `16`, `0`, `10` | Layout. 62 is iOS 26's tab bar height; labels don't scale with the system font, so the bar keeps its height. |
| `labels`, `iconSize`, `labelStyle`, `style` | `true`, `24` | |
| `activeColor`, `inactiveColor` | theme accent, adaptive | |
| `adaptive` | `true` | Labels follow the page under the bar. |
| `glass` | | The bar's glass ([look options](#look-options)). |
| `contrast` | `{ tint: '#8E8E93', amount: 0.16 }` | A grey tint over light pages so the bar never vanishes. `false` turns it off. |
| `backdropId` | the provider's | The page the bar bends. |
| `bubble` | `{}` | `{ tint: { light, dark }, tintAmount, rest, lifted, holdDelay: 220, stretch: true, inset: 4 }`, or `false`. |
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
