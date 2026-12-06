// Photos from Unsplash (free to use), the same ones as the web demo.
const photo = (id: string, w = 600) => `https://images.unsplash.com/${id}?w=${w}&q=75&auto=format&fit=crop`

export const HERO = {
  kicker: 'TOP PICK',
  title: 'Golden Hour',
  image: photo('photo-1503803548695-c2a7b4a5b875', 1000),
}

export type Playlist = { title: string; subtitle: string; image: string }

export const PLAYLISTS: Playlist[] = [
  { title: 'Deep Blue', subtitle: 'Ambient', image: photo('photo-1518837695005-2083093ee35b') },
  { title: 'Fern', subtitle: 'Indie pop', image: photo('photo-1531156992292-d36397ee9184') },
  { title: 'Milky Way', subtitle: 'Late night', image: photo('photo-1528353518104-dbd48bee7bc4') },
  { title: 'Dunes', subtitle: 'Afrobeats', image: photo('photo-1542401886-65d6c61db217') },
  { title: 'Glacier Lake', subtitle: 'Focus', image: photo('photo-1559310589-2673bfe16970') },
  { title: 'Blossom', subtitle: 'Throwbacks', image: photo('photo-1522383225653-ed111181a951') },
  { title: 'Ocean', subtitle: 'Chill', image: photo('photo-1507525428034-b723cf961d3e') },
  { title: 'Ember', subtitle: 'Rock', image: photo('photo-1571142191114-feec5c22f686') },
  { title: 'Cloud', subtitle: 'Acoustic', image: photo('photo-1501630834273-4b5604d2ee31') },
]

export type Station = { title: string; subtitle: string; image: string }

/** Browse: radio stations, big and wide. */
export const STATIONS: Station[] = [
  { title: 'Cloud Radio', subtitle: 'Live · Ambient', image: photo('photo-1529697216570-f48ef8f6b2dd', 900) },
  { title: 'Night Sky', subtitle: 'Live · Electronic', image: photo('photo-1475274047050-1d0c0975c63e', 900) },
  { title: 'Lanterns', subtitle: 'Live · Lo-fi', image: photo('photo-1534214526114-0ea4d47b04f2', 900) },
]

/** Browse: genres, as square tiles. */
export const GENRES: Station[] = [
  { title: 'Desert', subtitle: 'Afro house', image: photo('photo-1765498069280-b863094c17bf') },
  { title: 'Forest', subtitle: 'Folk', image: photo('photo-1767022724846-26373be6f80d') },
  { title: 'Snowfall', subtitle: 'Classical', image: photo('photo-1768762772802-bd9a3152ea96') },
  { title: 'Lavender', subtitle: 'Dream pop', image: photo('photo-1600759487717-62bbb608106e') },
  { title: 'Ember', subtitle: 'Soul', image: photo('photo-1596860899920-c3fe864485d9') },
  { title: 'Glacier', subtitle: 'Post-rock', image: photo('photo-1549598685-0058b114c9d6') },
]

/** Library: what you've saved. */
export const SAVED: Station[] = [
  { title: 'Meadow', subtitle: 'Album · 12 songs', image: photo('photo-1778163536434-1c4fcbc45446', 300) },
  { title: 'Dusk', subtitle: 'Playlist · 48 songs', image: photo('photo-1779380033776-ca3c5e64c893', 300) },
  { title: 'Pines', subtitle: 'Album · 9 songs', image: photo('photo-1440581572325-0bea30075d9d', 300) },
  { title: 'Coral', subtitle: 'Single', image: photo('photo-1546026423-cc4642628d2b', 300) },
  { title: 'Snow', subtitle: 'Playlist · 21 songs', image: photo('photo-1491002052546-bf38f186af56', 300) },
  { title: 'Neon', subtitle: 'Album · 14 songs', image: photo('photo-1601042879364-f3947d3f9c16', 300) },
  { title: 'Fern', subtitle: 'EP · 5 songs', image: photo('photo-1599148401005-fe6d7497cb5e', 300) },
  { title: 'Dunes', subtitle: 'Playlist · 33 songs', image: photo('photo-1509316785289-025f5b846b35', 300) },
  { title: 'Harbour', subtitle: 'Album · 11 songs', image: photo('photo-1559825481-12a05cc00344', 300) },
]
