/**
 * One run of film-sync: the Letterboxd diary entries that are new since the cursor (the `letterboxd` table workers/activity fills from the RSS feed)
 * go to the owner's Trakt history, and their ratings (×2: half stars to 1–10) to Trakt's ratings. One way only, and nothing is taken away.
 *
 * Trakt does not tell a play it has from a new one, so an entry is left out when Trakt has the same film within a day of it already (`watches`,
 * which activity fills from Trakt): a film scrobbled on Trakt and logged on Letterboxd, one Trakt imported itself, or one that came from Trakt in
 * a Letterboxd CSV import (scripts/letterboxd-csv.ts) is never sent back. Entries without a TMDB id are left out: a title search could find the
 * wrong film.
 */

import type { Database, Row } from "@lmfaole/worker/d1"
import type { Fetch } from "@lmfaole/worker/fetch"

import { eveningInOslo, iso, near, osloDay } from "./days.ts"
import { API, AUTH, headers, historyBody, parseToken, parseWrite, ratingsBody, refreshBody, storedToken, type Play, type Rated, type Token } from "./trakt.ts"

export interface Env {
  TRAKT_CLIENT_ID: string
  /** Only where Trakt gave the app one (it is deprecated, and new apps get none). */
  TRAKT_CLIENT_SECRET?: string
}

/** Where the run keeps what it needs the next time (the Worker's KV namespace). */
export interface Store {
  get(key: string): Promise<string | null>
  put(key: string, value: string): Promise<void>
}

/** `published_at` of the newest diary entry handled. */
export const CURSOR = "cursor"
/** The Trakt token (`Token` as JSON), written by `npm run auth` and replaced at every refresh. */
export const TOKEN = "trakt_token"

/** A refresh this long before the token runs out: with a run every three hours, a token of seven days is refreshed about two days early. */
const MARGIN = 2 * 86_400

export interface Options {
  fetch: Fetch
  /** Seconds since 1970. */
  now: number
  /** Milliseconds between the two writes: Trakt allows one POST a second. */
  pause: number
  log: (message: string) => void
}

export interface Entry {
  id: string
  watchedOn: string
  publishedAt: number
  tmdbId: number | null
  rating: number | null
  title: string
}

export interface Result {
  plays: number
  ratings: number
  /** Entries Trakt has already. */
  known: number
  /** Entries without a TMDB id, and those Trakt did not find. */
  skipped: number
  cursor: number | null
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** The access token, refreshed first where it is near its end. The new pair is stored before anything else: the old refresh token is dead already. */
export async function accessToken(env: Env, store: Store, options: Options): Promise<string> {
  const stored = storedToken(await store.get(TOKEN))
  if (stored === null) throw new Error("film-sync: no Trakt token in KV; run npm run auth")
  if (stored.expiresAt - options.now > MARGIN) return stored.accessToken
  const answer = await options.fetch(`${AUTH}/oauth/token`, { method: "POST", headers: headers(env.TRAKT_CLIENT_ID), body: refreshBody(env.TRAKT_CLIENT_ID, env.TRAKT_CLIENT_SECRET, stored.refreshToken) })
  const token: Token | null = parseToken(await answer.json().catch(() => null), options.now)
  if (!answer.ok || token === null) throw new Error(`film-sync: Trakt gave no new token (${answer.status}); run npm run auth again`)
  await store.put(TOKEN, JSON.stringify(token))
  options.log("film-sync: Trakt token refreshed")
  return token.accessToken
}

/** When the watch is given to Trakt: the moment it was logged where that was on the day watched, or else that day's evening. */
export function watchedAt(entry: Entry): string {
  return iso(osloDay(entry.publishedAt) === entry.watchedOn ? entry.publishedAt : eveningInOslo(entry.watchedOn))
}

/** Half stars (0.5–5) as Trakt's 1–10. */
export const traktRating = (stars: number): number => Math.min(10, Math.max(1, Math.round(stars * 2)))

const NEW = "SELECT id, watched_on, published_at, tmdb_id, rating, title FROM letterboxd WHERE published_at > ?1 ORDER BY published_at, id"
const WATCHED = "SELECT tmdb_id, watched_at FROM watches WHERE type = 'movie' AND tmdb_id IN (SELECT tmdb_id FROM letterboxd WHERE published_at > ?1)"
const RATED = `SELECT json_extract(raw, '$.movie.ids.tmdb') AS tmdb_id, rating FROM ratings
  WHERE type = 'movie' AND json_extract(raw, '$.movie.ids.tmdb') IN (SELECT tmdb_id FROM letterboxd WHERE published_at > ?1)`

const entry = (row: Row): Entry => ({
  id: String(row["id"]),
  watchedOn: String(row["watched_on"]),
  publishedAt: Number(row["published_at"]),
  tmdbId: row["tmdb_id"] === null ? null : Number(row["tmdb_id"]),
  rating: row["rating"] === null ? null : Number(row["rating"]),
  title: String(row["title"]),
})

/** The plays and ratings to send for `entries`, given what Trakt has: its plays (TMDB id, seconds) and its ratings (TMDB id → 1–10). */
export function plan(entries: readonly Entry[], watched: readonly [number, number][], rated: ReadonlyMap<number, number>): { plays: Play[]; ratings: Rated[]; known: number; skipped: Entry[] } {
  const days = new Map<number, string[]>()
  for (const [tmdbId, at] of watched) days.set(tmdbId, [...(days.get(tmdbId) ?? []), osloDay(at)])
  const plays: Play[] = []
  const ratings = new Map<number, Rated>()
  const skipped: Entry[] = []
  let known = 0
  for (const e of entries) {
    if (e.tmdbId === null) {
      skipped.push(e)
      continue
    }
    if ((days.get(e.tmdbId) ?? []).some((day) => near(day, e.watchedOn))) known++
    else plays.push({ tmdbId: e.tmdbId, watchedAt: watchedAt(e) })
    // The newest entry's rating wins (the entries come oldest first); one Trakt has already is not sent again.
    if (e.rating !== null && e.rating > 0) {
      const rating = traktRating(e.rating)
      if (rated.get(e.tmdbId) === rating) ratings.delete(e.tmdbId)
      else ratings.set(e.tmdbId, { tmdbId: e.tmdbId, rating, ratedAt: iso(e.publishedAt) })
    }
  }
  return { plays, ratings: [...ratings.values()], known, skipped }
}

async function write(path: string, body: string, env: Env, token: string, options: Options): Promise<{ added: number; notFound: number[] }> {
  const answer = await options.fetch(`${API}${path}`, { method: "POST", headers: headers(env.TRAKT_CLIENT_ID, token), body })
  if (answer.status === 401) throw new Error(`film-sync: Trakt turned the token down for ${path}; run npm run auth again`)
  // 420: an account limit (retrying does not help); 426: VIP only; 429: one write a second.
  if (!answer.ok) throw new Error(`film-sync: Trakt answered ${answer.status} for ${path}`)
  return parseWrite(await answer.json().catch(() => null))
}

/** A run: one KV read for the token (and a refresh with a KV write, every few days), one for the cursor, one D1 batch, at most two writes to Trakt and one KV write. */
export async function sync(env: Env, db: Database, store: Store, options: Options): Promise<Result> {
  const token = await accessToken(env, store, options)
  const stored = await store.get(CURSOR)
  const cursor = stored === null ? null : Number(stored)
  const after = cursor ?? 0
  const [fresh, watched, rated] = (await db.batch([db.prepare(NEW).bind(after), db.prepare(WATCHED).bind(after), db.prepare(RATED).bind(after)])) as { results: Row[] }[]
  const entries = (fresh?.results ?? []).map(entry)
  if (entries.length === 0) {
    options.log("film-sync: no new diary entries")
    return { plays: 0, ratings: 0, known: 0, skipped: 0, cursor }
  }
  const { plays, ratings, known, skipped } = plan(
    entries,
    (watched?.results ?? []).map((row) => [Number(row["tmdb_id"]), Number(row["watched_at"])]),
    new Map((rated?.results ?? []).map((row) => [Number(row["tmdb_id"]), Number(row["rating"])])),
  )
  for (const e of skipped) options.log(`film-sync: no TMDB id, left out: ${e.title} (${e.watchedOn})`)

  let notFound = 0
  let added = 0
  if (plays.length > 0) {
    const history = await write("/sync/history", historyBody(plays), env, token, options)
    added = history.added
    notFound += history.notFound.length
    for (const id of history.notFound) options.log(`film-sync: Trakt has no film with TMDB id ${id}`)
  }
  let ratedCount = 0
  if (ratings.length > 0) {
    if (plays.length > 0 && options.pause > 0) await sleep(options.pause)
    ratedCount = (await write("/sync/ratings", ratingsBody(ratings), env, token, options)).added
  }
  const done = Math.max(after, ...entries.map((e) => e.publishedAt))
  await store.put(CURSOR, String(done))
  options.log(`film-sync: ${added} plays and ${ratedCount} ratings to Trakt, ${known} already there, ${skipped.length + notFound} left out`)
  return { plays: added, ratings: ratedCount, known, skipped: skipped.length + notFound, cursor: done }
}
