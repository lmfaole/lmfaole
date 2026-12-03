/**
 * The Worker's end of `stored.ts` and `stream.ts`: the stream of a view, read from the activity Worker's D1 databases (`MUSIC`, `WATCHING`, `GAMES`), only
 * those the view's kind needs, all at once. A database that is not bound (`astro dev` without them), has not got its tables yet or cannot answer gives no
 * lines (`readOr`: anything but a missing table is logged), so one that fails never takes the others' lines with it. Only ever reads, and never asks
 * anything outside Cloudflare.
 */

import { env } from 'cloudflare:workers'

import { type Database, readOr } from '@lmfaole/web/d1'

import { storedListens, storedSessions, storedWatching } from './stored.ts'
import { needs, type StreamData, type StreamView, windowOf } from './stream.ts'

/** A binding of the Worker (a database, a rate limit), as it is. */
export const binding = (name: string): unknown => env[name]

/** `CF_BEACON_TOKEN`: the Web Analytics site's token, public; empty, no beacon. */
export const beaconToken = (): string => {
  const token = binding('CF_BEACON_TOKEN')
  return typeof token === 'string' ? token : ''
}

/** A database, or `fallback` where it cannot answer; a failure is logged by the database's name. */
const read = <T>(name: 'MUSIC' | 'WATCHING' | 'GAMES', ask: (db: Database) => Promise<T>, fallback: T): Promise<T> =>
  readOr({ binding: binding(name), what: `${name}: the stream`, ask, fallback })

/** What the view's month has of its kind, from each database it needs. */
export async function streamData(view: StreamView): Promise<StreamData> {
  const window = windowOf(view.month)
  const wanted = needs(view.type)
  const [listens, watching, sessions] = await Promise.all([
    wanted.music ? read('MUSIC', (db) => storedListens(db, window), []) : [],
    wanted.watching ? read('WATCHING', (db) => storedWatching(db, window), { watches: [], diary: [] }) : { watches: [], diary: [] },
    wanted.games ? read('GAMES', (db) => storedSessions(db, window), []) : [],
  ])
  return { listens, ...watching, sessions }
}
