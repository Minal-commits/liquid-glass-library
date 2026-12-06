# Changelog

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
