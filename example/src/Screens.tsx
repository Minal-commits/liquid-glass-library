import { useState } from 'react'
import { Image, ImageBackground, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { GlassSwitch } from '@minalranjit/react-native-liquidglass'
import { GENRES, HERO, PLAYLISTS, SAVED, STATIONS } from './data'
import { Page, s as page } from './Page'

/* The three tabs. Each is a <Page>: its own backdrop, so the glass over it bends it. */

export function HomeScreen() {
  const { width } = useWindowDimensions()
  const [autoplay, setAutoplay] = useState(true)
  const [lossless, setLossless] = useState(false)
  const W = width - 32
  const tile = (W - 14) / 2

  return (
    <Page route="Home" title="Listen Now">
      <ImageBackground source={{ uri: HERO.image }} style={[s.hero, { width: W }]} imageStyle={s.radius}>
        <View style={s.shade} />
        <Text style={s.kicker}>{HERO.kicker}</Text>
        <Text style={s.heroTitle}>{HERO.title}</Text>
      </ImageBackground>

      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.rowLabel}>Autoplay</Text>
          <GlassSwitch value={autoplay} onValueChange={setAutoplay} />
        </View>
        <View style={s.sep} />
        <View style={s.row}>
          <Text style={s.rowLabel}>Lossless audio</Text>
          <GlassSwitch value={lossless} onValueChange={setLossless} />
        </View>
      </View>

      <Text style={page.h2}>Made for you</Text>
      <View style={page.grid}>
        {PLAYLISTS.map((p) => (
          <View key={p.title} style={{ width: tile }}>
            <Image source={{ uri: p.image }} style={[page.cover, { width: tile, height: tile }]} />
            <Text style={page.tileTitle}>{p.title}</Text>
            <Text style={page.tileSub}>{p.subtitle}</Text>
          </View>
        ))}
      </View>
    </Page>
  )
}

export function BrowseScreen() {
  const { width } = useWindowDimensions()
  const W = width - 32
  const tile = (W - 14) / 2

  return (
    <Page route="Browse" title="Browse">
      <Text style={[page.h2, { marginTop: 0 }]}>Live radio</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.rail}>
        {STATIONS.map((st) => (
          <ImageBackground key={st.title} source={{ uri: st.image }} style={[s.station, { width: W * 0.86 }]} imageStyle={s.radius}>
            <View style={s.shade} />
            <Text style={s.kicker}>{st.subtitle.toUpperCase()}</Text>
            <Text style={s.stationTitle}>{st.title}</Text>
          </ImageBackground>
        ))}
      </ScrollView>

      <Text style={page.h2}>Genres</Text>
      <View style={page.grid}>
        {GENRES.map((g) => (
          <ImageBackground key={g.title} source={{ uri: g.image }} style={[s.genre, { width: tile, height: tile * 0.7 }]} imageStyle={s.radiusSm}>
            <View style={s.shade} />
            <Text style={s.genreTitle}>{g.title}</Text>
            <Text style={s.genreSub}>{g.subtitle}</Text>
          </ImageBackground>
        ))}
      </View>
    </Page>
  )
}

export function LibraryScreen() {
  const { width } = useWindowDimensions()
  const W = width - 32
  const tile = (W - 28) / 3

  return (
    <Page route="Library" title="Library">
      <View style={s.card}>
        {['Playlists', 'Artists', 'Albums', 'Songs', 'Downloaded'].map((label, i) => (
          <View key={label}>
            {i > 0 && <View style={s.sep} />}
            <View style={s.row}>
              <Text style={[s.rowLabel, { color: '#0A84FF' }]}>{label}</Text>
              <Text style={s.chevron}>›</Text>
            </View>
          </View>
        ))}
      </View>

      <Text style={page.h2}>Recently added</Text>
      <View style={page.grid}>
        {SAVED.map((a) => (
          <View key={a.title} style={{ width: tile }}>
            <Image source={{ uri: a.image }} style={[page.cover, { width: tile, height: tile, borderRadius: 12 }]} />
            <Text style={[page.tileTitle, { fontSize: 14 }]} numberOfLines={1}>
              {a.title}
            </Text>
            <Text style={[page.tileSub, { fontSize: 12 }]} numberOfLines={1}>
              {a.subtitle}
            </Text>
          </View>
        ))}
      </View>
    </Page>
  )
}

const s = StyleSheet.create({
  hero: { height: 210, justifyContent: 'flex-end', padding: 18, overflow: 'hidden', borderRadius: 24 },
  radius: { borderRadius: 24 },
  radiusSm: { borderRadius: 16 },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.14)' },
  kicker: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  heroTitle: { color: '#fff', fontSize: 44, fontWeight: '800', lineHeight: 46, letterSpacing: -1 },
  card: { backgroundColor: '#fff', borderRadius: 20, marginTop: 14, paddingHorizontal: 16 },
  row: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowLabel: { fontSize: 17, color: '#111' },
  chevron: { fontSize: 24, color: '#c7c7cc', marginTop: -2 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(60,60,67,0.2)' },
  bleed: { marginHorizontal: -16 },
  rail: { paddingHorizontal: 16, gap: 12 },
  station: { height: 230, justifyContent: 'flex-end', padding: 18, overflow: 'hidden', borderRadius: 24 },
  stationTitle: { color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: -0.6 },
  genre: { justifyContent: 'flex-end', padding: 12, overflow: 'hidden', borderRadius: 16 },
  genreTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  genreSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
})
