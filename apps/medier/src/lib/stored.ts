/**
 * What the stream reads from the activity Worker's D1 databases (`workers/activity`, which fills them every three hours), through `@lmfaole/web/d1`: four
 * queries in three round trips, one batch per database. `MUSIC`: the listens. `WATCHING`: Trakt's history and Letterboxd's diary, together. `GAMES`: the
 * `sessions` view, with each game's name. Every query is bound to one month, as epoch seconds (Letterboxd's day as `YYYY-MM-DD`, which is how it is
 * stored), and capped, so a heavy month is still one page. Only `SELECT`, never a write or a migration: the migrations are the activity Worker's.
 * Columns are named one by one, and a row that cannot make a line of the stream (no time, no title) is left out here. Pure but for the database.
 */

import { type Database, num, readAll, type Row, str } from '@lmfaole/web/d1'

/** A stretch of time in epoch seconds (`end` is not part of it), and the same stretch as the calendar days it covers (`next` is not part of it). */
export interface Window {
  start: number
  end: number
  first: string
  next: string
}

/** The most rows each query gives: far more than a month usually has, few enough that the page stays one page. */
export const LIMITS = { listens: 1000, watches: 300, diary: 300, sessions: 200 } as const

export const SQL = {
  /** The primary key begins with `listened_at`, so this is an ordered scan of the month. */
  listens: `SELECT listened_at, artist, track, album, release_mbid FROM listens
    WHERE listened_at >= ? AND listened_at < ? ORDER BY listened_at DESC LIMIT ${LIMITS.listens}`,
  /** Trakt's slug of the film or the show is only in the entry as Trakt gave it (`raw`); it makes the address on trakt.tv. */
  watches: `SELECT id, watched_at, type, title, show, season, episode, tmdb_id,
      COALESCE(json_extract(raw, '$.movie.ids.slug'), json_extract(raw, '$.show.ids.slug')) AS slug
    FROM watches WHERE watched_at >= ? AND watched_at < ? ORDER BY watched_at DESC LIMIT ${LIMITS.watches}`,
  diary: `SELECT id, watched_on, published_at, title, year, rating, rewatch, tmdb_id, link, poster FROM letterboxd
    WHERE watched_on >= ? AND watched_on < ? ORDER BY watched_on DESC, published_at DESC LIMIT ${LIMITS.diary}`,
  /** A session ends when it was last seen; a RetroAchievements session has no minutes (the service does not count them). */
  sessions: `SELECT session.source, session.game_id, session.last_seen, session.minutes, game.name
    FROM sessions AS session JOIN games AS game ON game.source = session.source AND game.game_id = session.game_id
    WHERE session.last_seen >= ? AND session.last_seen < ? ORDER BY session.last_seen DESC LIMIT ${LIMITS.sessions}`,
} as const

/** One play, from the listens (ListenBrainz's, as Last.fm has them too). */
export interface Listen {
  at: number
  artist: string
  track: string
  album: string | null
  /** MusicBrainz's release, whose cover the Cover Art Archive has. */
  releaseMbid: string | null
}

/** One entry of Trakt's history: a film, or an episode of a show. */
export interface TraktWatch {
  id: number
  at: number
  kind: 'film' | 'episode'
  /** The film's title, or the episode's own. */
  title: string
  /** The show's title, for an episode. */
  show: string | null
  season: number | null
  episode: number | null
  /** TMDB's id of the film: how a Letterboxd entry of the same film is known. */
  tmdbId: number | null
  slug: string | null
}

/** One entry of Letterboxd's diary: a film, on a day. */
export interface DiaryEntry {
  id: string
  /** The day it was watched, `YYYY-MM-DD`. */
  day: string
  /** When it was logged (epoch seconds), usually the evening it was watched. */
  publishedAt: number
  title: string
  year: number | null
  /** 0.5 to 5 stars; none where it was not rated. */
  rating: number | null
  rewatch: boolean
  tmdbId: number | null
  /** The entry's own page on Letterboxd. */
  link: string
  poster: string | null
}

/** A stretch of play of one game, as the `sessions` view makes it of the play events. */
export interface GameSession {
  source: 'steam' | 'ra'
  /** Steam's app id, or RetroAchievements' game id. */
  gameId: number
  /** When it was last seen being played. */
  at: number
  /** How long it grew by, where the source counts it (Steam). */
  minutes: number | null
  name: string
}

const DAY = /^\d{4}-\d{2}-\d{2}$/u

export function listenOf(row: Row): Listen | null {
  const at = num(row['listened_at'])
  const artist = str(row['artist'])
  const track = str(row['track'])
  if (at === null || artist === null || track === null) return null
  return { at, artist, track, album: str(row['album']), releaseMbid: str(row['release_mbid']) }
}

export function traktWatchOf(row: Row): TraktWatch | null {
  const id = num(row['id'])
  const at = num(row['watched_at'])
  const type = str(row['type'])
  const title = str(row['title'])
  if (id === null || at === null || title === null || (type !== 'movie' && type !== 'episode')) return null
  const show = str(row['show'])
  if (type === 'episode' && show === null) return null
  return {
    id,
    at,
    kind: type === 'movie' ? 'film' : 'episode',
    title,
    show,
    season: num(row['season']),
    episode: num(row['episode']),
    tmdbId: num(row['tmdb_id']),
    slug: str(row['slug']),
  }
}

export function diaryEntryOf(row: Row): DiaryEntry | null {
  const id = str(row['id'])
  const day = str(row['watched_on'])
  const title = str(row['title'])
  const link = str(row['link'])
  if (id === null || day === null || !DAY.test(day) || title === null || link === null) return null
  return {
    id,
    day,
    publishedAt: num(row['published_at']) ?? 0,
    title,
    year: num(row['year']),
    rating: num(row['rating']),
    rewatch: num(row['rewatch']) === 1,
    tmdbId: num(row['tmdb_id']),
    link,
    poster: str(row['poster']),
  }
}

export function gameSessionOf(row: Row): GameSession | null {
  const source = str(row['source'])
  const gameId = Number(str(row['game_id']))
  const at = num(row['last_seen'])
  const name = str(row['name'])
  if ((source !== 'steam' && source !== 'ra') || !Number.isInteger(gameId) || gameId <= 0 || at === null || name === null) return null
  const minutes = num(row['minutes'])
  return { source, gameId, at, minutes: minutes !== null && minutes > 0 ? minutes : null, name }
}

const rowsOf = <T>(rows: readonly Row[] | undefined, read: (row: Row) => T | null): T[] => (rows ?? []).flatMap((row) => read(row) ?? [])

/** The month's listens, newest first. Throws where the database cannot answer (`runtime.ts` shows none then). */
export async function storedListens(db: Database, window: Window): Promise<Listen[]> {
  const [rows] = await readAll(db, [{ sql: SQL.listens, params: [window.start, window.end] }])
  return rowsOf(rows, listenOf)
}

/** The month's films and episodes from Trakt, and its diary from Letterboxd, in one round trip. */
export async function storedWatching(db: Database, window: Window): Promise<{ watches: TraktWatch[]; diary: DiaryEntry[] }> {
  const [watches, diary] = await readAll(db, [
    { sql: SQL.watches, params: [window.start, window.end] },
    { sql: SQL.diary, params: [window.first, window.next] },
  ])
  return { watches: rowsOf(watches, traktWatchOf), diary: rowsOf(diary, diaryEntryOf) }
}

/** The month's sessions of play, by when each ended. */
export async function storedSessions(db: Database, window: Window): Promise<GameSession[]> {
  const [rows] = await readAll(db, [{ sql: SQL.sessions, params: [window.start, window.end] }])
  return rowsOf(rows, gameSessionOf)
}
