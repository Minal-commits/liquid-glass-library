import { NavigationContainer } from '@react-navigation/native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { GlassNavigationTabBar, GlassProvider } from '@minalranjit/react-native-liquidglass'
import { Icon } from './src/Icons'
import { pageBackdrop } from './src/Page'
import { BrowseScreen, HomeScreen, LibraryScreen } from './src/Screens'

/*
  The music app from the web demo, made from the package's components. Three tabs on a React
  Navigation bottom-tab navigator (the one Expo Router's <Tabs> uses) with the liquid glass bar
  as its `tabBar`. Each page sits in its own <GlassBackdrop>, and the glass over it bends it.
*/

const Tab = createBottomTabNavigator()

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {/* one theme for every component; screens nest their own provider for their backdrop */}
      <GlassProvider theme={{ accent: '#0A84FF' }}>
        <NavigationContainer>
          <Tab.Navigator
            screenOptions={{ headerShown: false }}
            tabBar={(props) => (
              <GlassNavigationTabBar
                {...props}
                backdropId={pageBackdrop}
                search={{ placeholder: 'Artists, songs, playlists' }}
              />
            )}
          >
            <Tab.Screen
              name="Home"
              component={HomeScreen}
              options={{ tabBarIcon: ({ color, size }) => <Icon name="home" color={color} size={size} /> }}
            />
            <Tab.Screen
              name="Browse"
              component={BrowseScreen}
              options={{ tabBarIcon: ({ color, size }) => <Icon name="browse" color={color} size={size} /> }}
            />
            <Tab.Screen
              name="Library"
              component={LibraryScreen}
              options={{ tabBarIcon: ({ color, size }) => <Icon name="library" color={color} size={size} /> }}
            />
          </Tab.Navigator>
        </NavigationContainer>
      </GlassProvider>
    </SafeAreaProvider>
  )
}
