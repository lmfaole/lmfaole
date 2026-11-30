import assert from "node:assert/strict"
import { test } from "node:test"

import { fakeFetch, migratedSqlite, sqliteD1, type Call } from "@lmfaole/worker/testing"

import { eveningInOslo, osloDay } from "./days.ts"
import { CURSOR, sync, TOKEN, traktRating, watchedAt, type Env, type Options, type Store } from "./sync.ts"

const ENV: Env = { TRAKT_CLIENT_ID: "client" }
const NOW = Date.UTC(2026, 10, 30, 12) / 1000
const at = (isoTime: string): number => Date.parse(isoTime) / 1000

const memory = (start: Record<string, string> = {}): Store & { data: Map<string, string> } => {
  const data = new Map(Object.entries(start))
  return { data, get: async (key) => data.get(key) ?? null, put: async (key, value) => void data.set(key, value) }
}
const token = (expiresAt = NOW + 7 * 86_400) => JSON.stringify({ accessToken: "access", refreshToken: "refresh", expiresAt })

function database() {
  const sqlite = migratedSqlite(new URL("../../activity/migrations/watching/", import.meta.url))
  const diary = (id: string, watchedOn: string, publishedAt: number, tmdbId: number | null, rating: number | null, title = id) =>
    sqlite
      .prepare("INSERT INTO letterboxd (id, kind, watched_on, title, year, rating, rewatch, liked, tmdb_id, review, link, poster, published_at, raw) VALUES (?, 'watch', ?, ?, 2020, ?, 0, 0, ?, NULL, '', NULL, ?, '')")
      .run(id, watchedOn, title, rating, tmdbId, publishedAt)
  const watch = (id: number, watchedAtTime: number, tmdbId: number) =>
    sqlite.prepare("INSERT INTO watches (id, watched_at, action, type, title, tmdb_id, raw) VALUES (?, ?, 'scrobble', 'movie', 'x', ?, '{}')").run(id, watchedAtTime, tmdbId)
  const rate = (traktId: number, tmdbId: number, rating: number) =>
    sqlite.prepare("INSERT INTO ratings (type, trakt_id, rating, rated_at, title, raw) VALUES ('movie', ?, ?, 0, 'x', ?)").run(traktId, rating, JSON.stringify({ movie: { ids: { tmdb: tmdbId } } }))
  return { db: sqliteD1(sqlite), diary, watch, rate }
}

function trakt(answers: { history?: unknown; ratings?: unknown; token?: Response } = {}) {
  return fakeFetch([
    [(call: Call) => call.url === "https://auth.trakt.tv/oauth/token", () => answers.token ?? { access_token: "new", refresh_token: "next", expires_in: 604_800, created_at: NOW }],
    [(call: Call) => call.url === "https://api.trakt.tv/sync/history", () => answers.history ?? { added: { movies: 1 }, not_found: { movies: [] } }],
    [(call: Call) => call.url === "https://api.trakt.tv/sync/ratings", () => answers.ratings ?? { added: { movies: 1 }, not_found: { movies: [] } }],
  ])
}

const options = (fetch: Options["fetch"]): Options => ({ fetch, now: NOW, pause: 0, log: () => {} })

test("days are Oslo's: an evening is 20:00 there in winter and in summer", () => {
  assert.equal(new Date(eveningInOslo("2026-01-10") * 1000).toISOString(), "2026-01-10T19:00:00.000Z")
  assert.equal(new Date(eveningInOslo("2026-07-10") * 1000).toISOString(), "2026-07-10T18:00:00.000Z")
  assert.equal(osloDay(at("2026-11-29T23:30:00Z")), "2026-11-30")
})

test("a watch logged on its day gets the moment it was logged; one logged later gets the evening of its day", () => {
  const entry = { id: "a", tmdbId: 1, rating: null, title: "a" }
  assert.equal(watchedAt({ ...entry, watchedOn: "2026-11-29", publishedAt: at("2026-11-29T21:40:00Z") }), "2026-11-29T21:40:00Z")
  assert.equal(watchedAt({ ...entry, watchedOn: "2026-11-27", publishedAt: at("2026-11-29T21:40:00Z") }), "2026-11-27T19:00:00Z")
})

test("half stars become Trakt's 1–10", () => {
  assert.deepEqual([0.5, 3.5, 5].map(traktRating), [1, 7, 10])
})

test("new diary entries go to Trakt's history and ratings; what Trakt has within a day, and what has no TMDB id, is left out", async () => {
  const { db, diary, watch, rate } = database()
  diary("new", "2026-11-28", at("2026-11-29T10:00:00Z"), 100, 3.5)
  diary("scrobbled", "2026-11-28", at("2026-11-29T10:01:00Z"), 200, 4)
  diary("no-id", "2026-11-28", at("2026-11-29T10:02:00Z"), null, 2)
  diary("rated-already", "2026-11-20", at("2026-11-29T10:03:00Z"), 300, 5)
  diary("old", "2026-01-01", at("2026-01-01T20:00:00Z"), 400, 1)
  watch(1, at("2026-11-27T23:10:00Z"), 200)
  watch(2, at("2026-11-01T20:00:00Z"), 100)
  rate(9, 300, 10)
  const store = memory({ [TOKEN]: token(), [CURSOR]: String(at("2026-06-01T00:00:00Z")) })
  const { fetch, calls } = trakt()

  const result = await sync(ENV, db, store, options(fetch))

  const history = calls.find((call) => call.url.endsWith("/sync/history"))
  assert.deepEqual(history?.body, {
    movies: [
      { ids: { tmdb: 100 }, watched_at: "2026-11-28T19:00:00Z" },
      { ids: { tmdb: 300 }, watched_at: "2026-11-20T19:00:00Z" },
    ],
  })
  assert.equal(history?.headers["Authorization"], "Bearer access")
  assert.equal(history?.headers["trakt-api-key"], "client")
  const ratings = calls.find((call) => call.url.endsWith("/sync/ratings"))
  assert.deepEqual(ratings?.body, {
    movies: [
      { ids: { tmdb: 100 }, rating: 7, rated_at: "2026-11-29T10:00:00Z" },
      { ids: { tmdb: 200 }, rating: 8, rated_at: "2026-11-29T10:01:00Z" },
    ],
  })
  assert.equal(store.data.get(CURSOR), String(at("2026-11-29T10:03:00Z")))
  assert.equal(result.known, 1)
  assert.equal(result.skipped, 1)
})

test("a run with nothing new writes nothing to Trakt and keeps the cursor", async () => {
  const { db, diary } = database()
  diary("seen", "2026-11-28", at("2026-11-29T10:00:00Z"), 100, null)
  const store = memory({ [TOKEN]: token(), [CURSOR]: String(at("2026-11-29T10:00:00Z")) })
  const { fetch, calls } = trakt()
  await sync(ENV, db, store, options(fetch))
  assert.deepEqual(calls, [])
  assert.equal(store.data.get(CURSOR), String(at("2026-11-29T10:00:00Z")))
})

test("a token near its end is refreshed and the new pair stored before the writes", async () => {
  const { db, diary } = database()
  diary("new", "2026-11-29", at("2026-11-29T21:00:00Z"), 100, null)
  const store = memory({ [TOKEN]: token(NOW + 3600) })
  const { fetch, calls } = trakt()
  await sync(ENV, db, store, options(fetch))
  assert.equal(calls[0]?.url, "https://auth.trakt.tv/oauth/token")
  assert.deepEqual(calls[0]?.body, { refresh_token: "refresh", client_id: "client", redirect_uri: "urn:ietf:wg:oauth:2.0:oob", grant_type: "refresh_token" })
  assert.deepEqual(JSON.parse(store.data.get(TOKEN) ?? "{}"), { accessToken: "new", refreshToken: "next", expiresAt: NOW + 604_800 })
  assert.equal(calls[1]?.headers["Authorization"], "Bearer new")
})

test("a refused refresh or a missing token fails the run and moves no cursor", async () => {
  const { db, diary } = database()
  diary("new", "2026-11-29", at("2026-11-29T21:00:00Z"), 100, null)
  const refused = memory({ [TOKEN]: token(NOW - 10) })
  await assert.rejects(sync(ENV, db, refused, options(trakt({ token: Response.json({ error: "invalid_grant" }, { status: 400 }) }).fetch)), /npm run auth/)
  assert.equal(refused.data.get(CURSOR), undefined)
  await assert.rejects(sync(ENV, db, memory(), options(trakt().fetch)), /no Trakt token/)
})

test("an account limit on Trakt fails the run and keeps the entries for the next", async () => {
  const { db, diary } = database()
  diary("new", "2026-11-29", at("2026-11-29T21:00:00Z"), 100, null)
  const store = memory({ [TOKEN]: token() })
  await assert.rejects(sync(ENV, db, store, options(trakt({ history: new Response("", { status: 420 }) }).fetch)), /420/)
  assert.equal(store.data.get(CURSOR), undefined)
})
