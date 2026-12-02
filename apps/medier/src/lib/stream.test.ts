import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import type { DiaryEntry, GameSession, Listen, TraktWatch } from './stored.ts'
import {
  coverOf,
  diaryEvent,
  diaryTime,
  lastfmTrackUrl,
  listenEvent,
  mergeFilms,
  neighbours,
  needs,
  ratingText,
  sessionEvent,
  streamEvents,
  streamHref,
  streamView,
  traktEvent,
  traktUrl,
  windowOf,
} from './stream.ts'

const at = (iso: string): number => Date.parse(iso) / 1000
/** Wednesday 2 December 2026 in Oslo. */
const NOW = Date.parse('2026-12-02T12:00:00Z')
const B = '/medier/'
const view = (query: string) => streamView(new URLSearchParams(query), NOW)

const MBID = 'b1a9c0e9-d987-4042-ae91-78d6a3267d69'
const listen = (over: Partial<Listen> = {}): Listen => ({
  at: at('2026-11-02T20:00:00Z'),
  artist: 'Björk',
  track: 'Army of Me',
  album: 'Post',
  releaseMbid: MBID,
  ...over,
})
const film = (over: Partial<TraktWatch> = {}): TraktWatch => ({
  id: 1,
  at: at('2026-11-05T21:00:00Z'),
  kind: 'film',
  title: 'Heat',
  show: null,
  season: null,
  episode: null,
  tmdbId: 949,
  slug: 'heat-1995',
  ...over,
})
const episode = (over: Partial<TraktWatch> = {}): TraktWatch =>
  film({ id: 2, at: at('2026-11-06T21:00:00Z'), kind: 'episode', title: 'Rix', show: 'Andor', season: 2, episode: 5, tmdbId: 111, slug: 'andor', ...over })
const entry = (over: Partial<DiaryEntry> = {}): DiaryEntry => ({
  id: 'letterboxd-review-1',
  day: '2026-11-05',
  publishedAt: at('2026-11-05T22:30:00Z'),
  title: 'Heat',
  year: 1995,
  rating: 4.5,
  rewatch: false,
  tmdbId: 949,
  link: 'https://letterboxd.com/x/film/heat/',
  poster: 'https://a.ltrbxd.com/heat.jpg',
  ...over,
})
const session = (over: Partial<GameSession> = {}): GameSession => ({
  source: 'steam',
  gameId: 753640,
  at: at('2026-11-10T20:00:00Z'),
  minutes: 125,
  name: 'Outer Wilds',
  ...over,
})

test('the address says the month and the kind: this month without one, and a 404 for a month that is none or has not begun, or a kind there is none of', () => {
  assert.deepEqual([view('')?.month.id, view('')?.type, view('')?.current], ['2026-12', null, true])
  assert.deepEqual(
    [view('for=2026-10&type=film')?.month.id, view('for=2026-10&type=film')?.type, view('for=2026-10&type=film')?.current],
    ['2026-10', 'film', false],
  )
  assert.equal(view('for=2026-12')?.current, true)
  for (const bad of ['for=2027-01', 'for=2026-13', 'for=nov', 'type=bok', 'type=', 'for=']) assert.equal(view(bad), null, bad)
})

test("a month's address leaves out what is the default, and its neighbours are named; this month has no newer one", () => {
  const october = view('for=2026-10&type=tv')
  assert.ok(october !== null)
  assert.equal(streamHref(B, { month: october.month, type: 'tv' }, NOW), '/medier/?for=2026-10&type=tv')
  assert.equal(streamHref(B, { month: october.month, type: null }, NOW), '/medier/?for=2026-10')
  assert.deepEqual(neighbours(B, october, NOW), {
    older: { href: '/medier/?for=2026-09&type=tv', label: 'September 2026' },
    newer: { href: '/medier/?for=2026-11&type=tv', label: 'November 2026' },
  })
  const december = view('')
  assert.ok(december !== null)
  assert.deepEqual(neighbours(B, december, NOW), { older: { href: '/medier/?for=2026-11', label: 'November 2026' } })
  // January leads back across the year.
  const january = view('for=2026-01')
  assert.ok(january !== null)
  assert.equal(neighbours(B, january, NOW).older.href, '/medier/?for=2025-12')
})

test('the month is bound as its seconds in Oslo and as its days, and a kind asks only its own database', () => {
  const november = view('for=2026-11')
  assert.ok(november !== null)
  assert.deepEqual(windowOf(november.month), { start: at('2026-10-31T23:00:00Z'), end: at('2026-11-30T23:00:00Z'), first: '2026-11-01', next: '2026-12-01' })
  assert.deepEqual(needs(null), { music: true, watching: true, games: true })
  assert.deepEqual(needs('tv'), { music: false, watching: true, games: false })
  assert.deepEqual(needs('spill'), { music: false, watching: false, games: true })
})

test('a play links to its song on Last.fm, with its cover by the release, and runs of one album fold', () => {
  assert.equal(lastfmTrackUrl('Sigur Rós', 'Hoppípolla'), 'https://www.last.fm/music/Sigur+R%C3%B3s/_/Hopp%C3%ADpolla')
  assert.equal(coverOf(MBID), `https://coverartarchive.org/release/${MBID}/front-250`)
  for (const bad of [null, '', 'not-an-mbid', `${MBID}/../x`]) assert.equal(coverOf(bad), null)
  assert.deepEqual(listenEvent(listen()), {
    id: `spilt-${at('2026-11-02T20:00:00Z')}`,
    at: '2026-11-02T20:00:00.000Z',
    kind: 'event',
    icon: 'music',
    summary: 'spilte',
    target: { label: 'Army of Me – Björk', href: 'https://www.last.fm/music/Bj%C3%B6rk/_/Army+of+Me' },
    group: 'album:björk/post',
    groupNoun: 'spor',
    picture: { kind: 'album', src: `https://coverartarchive.org/release/${MBID}/front-250` },
  })
  // No cover keeps its frame, and a song with no album runs with its artist's.
  const lone = listenEvent(listen({ album: null, releaseMbid: null }))
  assert.deepEqual([lone.group, lone.picture], ['artist:björk', { kind: 'album', src: null }])
})

test("a film and an episode link to Trakt's page of them, in an empty frame of their shape; a show's episodes fold", () => {
  assert.equal(traktUrl(film()), 'https://trakt.tv/movies/heat-1995')
  assert.equal(traktUrl(episode()), 'https://trakt.tv/shows/andor/seasons/2/episodes/5')
  assert.equal(traktUrl(episode({ season: null })), 'https://trakt.tv/shows/andor')
  for (const slug of [null, 'x/../y', 'https://evil']) assert.equal(traktUrl(film({ slug })), 'https://trakt.tv')
  const heat = traktEvent(film())
  assert.deepEqual(
    [heat.icon, heat.target, heat.group, heat.picture],
    ['film', { label: 'Heat', href: 'https://trakt.tv/movies/heat-1995' }, undefined, { kind: 'film', src: null }],
  )
  const andor = traktEvent(episode())
  assert.deepEqual(
    [andor.icon, andor.target?.label, andor.group, andor.groupNoun, andor.picture],
    ['tv', 'Andor, S2 E5', 'show:andor', 'episoder', { kind: 'show', src: null }],
  )
})

test("a diary entry links to Letterboxd's page with its poster and its stars, at the time it was logged where that was its day, else at noon", () => {
  assert.equal(ratingText(4.5), '4,5 av 5')
  assert.equal(ratingText(3), '3 av 5')
  const heat = diaryEvent(entry())
  assert.deepEqual(
    [heat.at, heat.summary, heat.target, heat.badge, heat.picture],
    [
      '2026-11-05T22:30:00.000Z',
      'så',
      { label: 'Heat', href: 'https://letterboxd.com/x/film/heat/' },
      '4,5 av 5',
      { kind: 'film', src: 'https://a.ltrbxd.com/heat.jpg' },
    ],
  )
  // Logged the morning after (in Oslo): noon of its own day.
  assert.equal(diaryTime(entry({ publishedAt: at('2026-11-06T08:00:00Z') })), at('2026-11-05T11:00:00Z'))
  // 23:30 UTC is already the next day in Oslo.
  assert.equal(diaryTime(entry({ day: '2026-11-06', publishedAt: at('2026-11-05T23:30:00Z') })), at('2026-11-05T23:30:00Z'))
  const again = diaryEvent(entry({ rewatch: true, rating: null, poster: 'javascript:alert(1)', link: 'ftp://x' }))
  assert.deepEqual([again.summary, again.badge, again.picture?.src, again.target], ['så igjen', undefined, null, { label: 'Heat' }])
})

test("a session links to the game on Steam, with Steam's header and its length; a retro game to RetroAchievements, in an empty frame and with no length", () => {
  const steam = sessionEvent(session())
  assert.deepEqual(
    [steam.icon, steam.summary, steam.target, steam.picture],
    [
      'game',
      'spilte',
      { label: 'Outer Wilds · 2 t', href: 'https://store.steampowered.com/app/753640/' },
      { kind: 'game', src: 'https://cdn.cloudflare.steamstatic.com/steam/apps/753640/header.jpg' },
    ],
  )
  const retro = sessionEvent(session({ source: 'ra', gameId: 1234, minutes: null, name: 'Super Metroid' }))
  assert.deepEqual(
    [retro.target, retro.picture],
    [
      { label: 'Super Metroid', href: 'https://retroachievements.org/game/1234' },
      { kind: 'game', src: null },
    ],
  )
})

test("a film in both on the same day in Oslo is Letterboxd's line at Trakt's time; on another day, or another film, both stay", () => {
  const merged = mergeFilms([film(), episode(), film({ id: 3, at: at('2026-11-20T20:00:00Z') }), film({ id: 4, tmdbId: 1, title: 'Other' })], [entry()])
  assert.deepEqual(
    merged.watches.map((watch) => watch.id),
    [2, 3, 4],
  )
  assert.deepEqual(merged.diary, [{ entry: entry(), at: at('2026-11-05T21:00:00Z') }])
  // Without Trakt's viewing, the diary keeps its own time.
  assert.deepEqual(mergeFilms([], [entry()]).diary, [{ entry: entry(), at: at('2026-11-05T22:30:00Z') }])
})

test('the stream is every line of the kind, newest first, with ids that stay unique for a double scrobble', () => {
  const data = {
    listens: [listen(), listen()],
    watches: [film(), episode()],
    diary: [entry()],
    sessions: [session()],
  }
  assert.deepEqual(
    streamEvents(data, null).map((event) => event.id),
    [
      `spilte-steam-753640-${at('2026-11-10T20:00:00Z')}`,
      'sett-2',
      'dagbok-letterboxd-review-1',
      `spilt-${at('2026-11-02T20:00:00Z')}`,
      `spilt-${at('2026-11-02T20:00:00Z')}-2`,
    ],
  )
  assert.deepEqual(
    streamEvents(data, 'film').map((event) => event.id),
    ['dagbok-letterboxd-review-1'],
  )
  assert.deepEqual(
    streamEvents(data, 'tv').map((event) => event.id),
    ['sett-2'],
  )
  assert.equal(streamEvents(data, 'musikk').length, 2)
  assert.equal(streamEvents(data, 'spill').length, 1)
  assert.deepEqual(streamEvents({ listens: [], watches: [], diary: [], sessions: [] }, null), [])
})
