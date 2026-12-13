import { useRef, useState } from 'react'
import { TextInput } from 'react-native'
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { GlassNavigationTabBar, GlassProvider, SYSTEM_BLUE, setGlassTabBarCollapsed } from '@minalranjit/react-native-liquidglass'
import { AddCityProvider, SearchPanel, useCitySearch } from './src/CitySearch'
import { CitiesScreen } from './src/screens/CitiesScreen'
import { TodayScreen } from './src/screens/TodayScreen'
import { SettingsSheetProvider } from './src/sheets/SettingsSheet'
import { Icon } from './src/ui/Icons'
import { pageBackdrop } from './src/ui/Page'
import { ToastProvider, useToast } from './src/ui/Toast'
import type { City } from './src/weather/api'
import { skyOf } from './src/weather/conditions'
import { WeatherProvider, useWeather } from './src/weather/store'

/*
  Liquid Weather: live forecasts from Open-Meteo, made from the library's components.

    Today   the selected city now, the next 24 hours, a 10-day sheet and the details
    Cities  saved cities: show, sort, add, remove (with undo)

  It starts with no cities: the user adds them (Search in the tab bar, or "Add a city").

  The tab bar's search finds cities (Open-Meteo); ⋯ menus on each page lead to the settings sheet,
  where the app's settings and the library's app-wide glass settings change everything live.
*/

const Tab = createBottomTabNavigator()
const navigation = createNavigationContainerRef<Record<string, undefined>>()

export default function App() {
  return (
    <SafeAreaProvider>
      <WeatherProvider>
        <Shell />
      </WeatherProvider>
    </SafeAreaProvider>
  )
}

function Shell() {
  const { selected, forecasts, settings } = useWeather()
  const now = selected ? forecasts[selected.id]?.data?.current : undefined
  const sky = now ? skyOf(now.code, now.isDay) : null
  // the theme's accent follows the weather (Settings → Accent follows the weather)
  const accent = settings.accentFromWeather && sky ? sky.accent : SYSTEM_BLUE
  const [route, setRoute] = useState('Today')

  return (
    <GlassProvider theme={{ accent }} preferSystemGlass={settings.systemGlass}>
      <StatusBar style={sky?.dark === false ? 'dark' : 'light'} />
      <ToastProvider backdropId={pageBackdrop(route)}>
        <SettingsSheetProvider backdropId={pageBackdrop(route)}>
          <AddCityProvider>
            <NavigationContainer ref={navigation} onStateChange={() => setRoute(navigation.getCurrentRoute()?.name ?? 'Today')}>
              <Tabs route={route} />
            </NavigationContainer>
          </AddCityProvider>
        </SettingsSheetProvider>
      </ToastProvider>
    </GlassProvider>
  )
}

function Tabs({ route }: { route: string }) {
  const { addCity, refresh, selected } = useWeather()
  const toast = useToast()
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const { results } = useCitySearch(query)
  const closeSearch = useRef<() => void>(() => {})

  const pick = (city: City) => {
    addCity(city)
    setQuery('')
    closeSearch.current()
    setGlassTabBarCollapsed(false)
    if (navigation.isReady()) navigation.navigate('Today')
    toast({ message: `Showing ${city.name}` })
  }

  return (
    <>
      <Tab.Navigator
        screenOptions={{ headerShown: false }}
        screenListeners={{
          // press and hold Today: refresh it
          tabLongPress: (e) => {
            if (selected && e.target?.startsWith('Today')) refresh(selected.id).then(() => toast({ message: `${selected.name} updated` }))
          },
        }}
        tabBar={(props) => (
          <GlassNavigationTabBar
            {...props}
            backdropId={pageBackdrop}
            search={{
              label: 'Search',
              onOpen: () => setSearching(true),
              onClose: () => {
                setSearching(false)
                setQuery('')
              },
              // our own field, so picking a result can close the search (it hands us `close`)
              renderField: ({ close, color, placeholderColor }) => {
                closeSearch.current = close
                return (
                  <TextInput
                    autoFocus
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search for a city"
                    placeholderTextColor={placeholderColor}
                    returnKeyType="search"
                    onSubmitEditing={() => results[0] && pick(results[0])}
                    style={{ color, fontSize: 17, paddingVertical: 0 }}
                    accessibilityLabel="Search for a city"
                  />
                )
              },
            }}
          />
        )}
      >
        <Tab.Screen
          name="Today"
          component={TodayScreen}
          options={{ tabBarIcon: ({ color, size }) => <Icon name="today" color={color} size={size} /> }}
        />
        <Tab.Screen
          name="Cities"
          component={CitiesScreen}
          options={{ tabBarIcon: ({ color, size }) => <Icon name="cities" color={color} size={size} /> }}
        />
      </Tab.Navigator>

      {searching && <SearchPanel query={query} onPick={pick} onDismiss={() => closeSearch.current()} backdropId={pageBackdrop(route)} />}
    </>
  )
}
