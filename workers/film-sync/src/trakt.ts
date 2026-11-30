/** What film-sync asks of Trakt: its OAuth (the device flow once, a refresh when the token is near its end) and the two writes, history and ratings.
 *  Pure, so a test pins the requests. Since 2026-11 every OAuth route is on auth.trakt.tv; the API stays on api.trakt.tv. */

export const AUTH = "https://auth.trakt.tv"
export const API = "https://api.trakt.tv"
/** The redirect a device or server app names: there is no page to go back to. */
const OOB = "urn:ietf:wg:oauth:2.0:oob"

/** What the Worker keeps in KV: the refresh token is single-use, so the pair Trakt gives back always replaces the stored one. Times in seconds since 1970. */
export interface Token {
  accessToken: string
  refreshToken: string
  expiresAt: number
}

type Json = Record<string, unknown>
const object = (value: unknown): Json => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : {})
const text = (value: unknown): string => (typeof value === "string" ? value : "")

export function headers(clientId: string, accessToken?: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "trakt-api-version": "2",
    "trakt-api-key": clientId,
    "User-Agent": "film-sync (+https://lmfaole.party)",
    ...(accessToken === undefined ? {} : { Authorization: `Bearer ${accessToken}` }),
  }
}

/** `client_secret` is deprecated and new apps get none; it is sent only where the app has one. */
const withSecret = (body: Json, clientSecret: string | undefined): string => JSON.stringify(clientSecret ? { ...body, client_secret: clientSecret } : body)

export const refreshBody = (clientId: string, clientSecret: string | undefined, refreshToken: string): string =>
  withSecret({ refresh_token: refreshToken, client_id: clientId, redirect_uri: OOB, grant_type: "refresh_token" }, clientSecret)

export const deviceCodeBody = (clientId: string): string => JSON.stringify({ client_id: clientId })

export const deviceTokenBody = (clientId: string, clientSecret: string | undefined, code: string): string => withSecret({ code, client_id: clientId }, clientSecret)

/** The token in an answer of /oauth/token or /oauth/device/token; `null` where it has none. `now` stands in for `created_at` when Trakt leaves it out. */
export function parseToken(answer: unknown, now: number): Token | null {
  const token = object(answer)
  const accessToken = text(token["access_token"])
  const refreshToken = text(token["refresh_token"])
  const expiresIn = Number(token["expires_in"])
  const createdAt = Number(token["created_at"]) || now
  if (accessToken === "" || refreshToken === "" || !Number.isFinite(expiresIn)) return null
  return { accessToken, refreshToken, expiresAt: createdAt + expiresIn }
}

/** A stored token (KV), or `null` where it is not one. */
export function storedToken(value: string | null): Token | null {
  if (value === null) return null
  try {
    const token = object(JSON.parse(value))
    const expiresAt = Number(token["expiresAt"])
    if (text(token["accessToken"]) === "" || text(token["refreshToken"]) === "" || !Number.isFinite(expiresAt)) return null
    return { accessToken: text(token["accessToken"]), refreshToken: text(token["refreshToken"]), expiresAt }
  } catch {
    return null
  }
}

export interface Play {
  tmdbId: number
  /** ISO 8601 in UTC: Trakt turns down a date alone. */
  watchedAt: string
}

export interface Rated {
  tmdbId: number
  /** 1–10. */
  rating: number
  ratedAt: string
}

export const historyBody = (plays: readonly Play[]): string => JSON.stringify({ movies: plays.map((play) => ({ ids: { tmdb: play.tmdbId }, watched_at: play.watchedAt })) })

export const ratingsBody = (rated: readonly Rated[]): string =>
  JSON.stringify({ movies: rated.map((item) => ({ ids: { tmdb: item.tmdbId }, rating: item.rating, rated_at: item.ratedAt })) })

/** How many movies a write added, and the TMDB ids Trakt did not find. */
export function parseWrite(answer: unknown): { added: number; notFound: number[] } {
  const body = object(answer)
  const added = Number(object(body["added"])["movies"]) || 0
  const missing = object(body["not_found"])["movies"]
  const notFound = (Array.isArray(missing) ? missing : []).map((item) => Number(object(object(item)["ids"])["tmdb"])).filter((id) => Number.isFinite(id) && id > 0)
  return { added, notFound }
}
