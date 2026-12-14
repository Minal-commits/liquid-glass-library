# Changelog

## 0.1.3

### Changed

- GlassTabBar is 62 pt tall by default, like iOS 26's tab bar, and keeps that height: labels (10 pt semibold) no longer grow with the system font size. The bubble's default inset is 4.
- Pressed and held, the selection lifts into a bigger lens that pops out past the bar on every side, like iOS 26's selection bubble. Lifted, it bends the page (so the part outside the bar shows real content) and the tab icons stay sharp on top. The bar swells slightly with it.

### Fixed

- GlassTabBar: the lifted lens no longer hangs off one end of the bar showing empty glass.
- GlassTabBar: the first search after launch no longer lifts the bar far above the keyboard. A cold keyboard sends two "shown" events; the second counted the raise twice. The bar now measures an anchor that never moves.
- GlassTabBar: Search opens again after closing it with the current-tab circle. The bar moves natively, so React kept the search button's search-mode position and its Pressable cancelled the next tap as "moved outside". The bar now commits its final layout once each move settles.

## 0.1.2

### Added

- `GlassBottomSheet`, an iOS-style sheet: detents (`medium`, `large`, fractions or points), a grabber, swipe-down / tap-outside / back to dismiss, floating clear glass below the top detent that reaches the edges and fills in at the top (iOS 26), optional dimming, keyboard avoidance and a ref with `snapTo` / `dismiss`.
- The sheet's labels pick dark or white from its `surface` colour (shown at `surfaceAmount` below the top detent, opaque at the top), so text stays readable over any page. `surface={false}` gives clear, adaptive glass.
- The sheet's handle has its own gesture (like @gorhom/bottom-sheet): it takes the touch as it starts, so dragging it always moves the sheet; a tap steps to the next detent. It sits above the content instead of over it, with a taller touch area. New props: `handleHeight`, `handleStyle`, `handleIndicatorStyle`, `renderHandle`, `enableHandlePanningGesture`, `enableContentPanningGesture`.
- `GlassBottomSheetScrollView`: scrolls until it reaches the top, then the drag moves the sheet.

### Fixed
- GlassTabBar: Android back closes an open search instead of leaving the screen.
- `GlassMenuList` with `checks` no longer leaves an empty tick column before every row: it only takes room while a row is ticked.

- GlassBottomSheet: a tall sheet with a text field no longer rises off the top of the screen when the keyboard opens; it gets shorter instead, so the field stays visible.

- Android: glass scrolled off screen no longer redraws every frame, and adaptive glass measures the screen once things settle instead of every 140 ms while scrolling. Long pages of cards scroll much more smoothly.

- iOS: `setShape` now cuts the glass to the two capsules. The tab bar's bubble no longer covers the whole bar, and the search drop visibly pulls away.
- Screen readers (Android TalkBack included) can select tabs and menu rows; the tab bar is a `tablist`.
- The tab bar picks the right tab when it isn't at `x = inset` (side safe areas, split screen, custom styles). `GlassNavigationTabBar` keeps clear of side safe areas.
- `GlassMorph` / `GlassMenu` no longer opens when closed again before it finished measuring.
- `GlassSwitch` springs back when a controlled parent keeps the old value.
- Android adaptive colour: measures what's under the glass without the glass's own tint and shade, so it no longer flickers when those change; glass in a Modal measures the right place.

### Changed

- README rewritten for newcomers: install, a first screen, recipes and fixes. Every prop and option moved to [docs/API.md](docs/API.md).
- The example app is now **Liquid Weather**: live forecasts and city search, using every component.

- `react-native-nitro-modules` is a required peer dependency (it always was in practice).
- Podspec points at this repository.
- README: install, usage and a component picker at the top.

## 0.1.1

- More npm keywords so the package is easier to find.

## 0.1.0 (first release)

Published as `@minalranjit/react-native-liquidglass` (npm refused the unscoped name as too close to an existing package).

### Components

- `Glass`, `GlassCard`, `GlassButton`, `GlassSwitch`, `GlassText`.
- `GlassMenu`, a button that morphs into a menu, plus its halves `GlassMorph` and `GlassMenuList`.
- `GlassTabBar`, the liquid tab bar: a search drop that pulls away on scroll, a lens bubble you can drag, and a search field that stays above the keyboard.
- `GlassNavigationTabBar`, a drop-in `tabBar` for Expo Router and React Navigation.

### Rendering

- An Android 13+ lens: an AGSL shader with Snell's-law refraction, dispersion and a specular rim. Liquid two-capsule shapes come from `setShape`.
- Adaptive label colour from a measurement of what's under the glass (Android).

### Theming

- A theme on `GlassProvider` (`accent`, `danger`, `labelOnLight`, `labelOnDark`, `surface`, `surfaceAmount`, `switchOn`, `switchOff`). Providers nest.
- Per-part options on every component, and app-wide glass settings.
