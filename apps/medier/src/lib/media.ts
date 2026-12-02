/**
 * The site's old addresses, and where each leads now. Before the one stream there were pages for each medium (`/musikk/`, `/film/`, `/tv/`, `/spill/`),
 * their history and their weeks and months (`/musikk/maned/2026-11/`, `/film/uke/2026-47/`), a page for each artist, album, song, film, show, person and
 * game, and before them the shared pages of film and TV (`/film-og-tv/…`) and of the music (`/historikk/`, `/uke/…`, `/maned/…`). They are bookmarked and
 * linked, so each leads, in one step, to the stream: of its kind, and of its month where it had one (a week's is the month its Monday is in). A page of one
 * thing leads to its kind's stream, which links out to the thing. Pure, with a test.
 */

import { parseMonth } from './months.ts'
import type { MediaType } from './stream.ts'
import { parseWeek } from './weeks.ts'

/** The kind each old first part of an address was: `null` for one of every kind (a person, film and TV together). */
const KINDS: Readonly<Record<string, MediaType | null>> = {
  musikk: 'musikk',
  film: 'film',
  tv: 'tv',
  spill: 'spill',
  personer: null,
  'film-og-tv': null,
  // The shared pages of before were the music's.
  historikk: 'musikk',
  uke: 'musikk',
  maned: 'musikk',
}

/** The month an old address was of: a month's page (`maned/2026-11`) or a week's (`uke/2026-47`), as the stream writes it. */
function monthOf(parts: readonly string[]): string | null {
  for (const [at, part] of parts.entries()) {
    const id = parts[at + 1]
    if (id === undefined) continue
    if (part === 'maned') return parseMonth(id)?.id ?? null
    if (part === 'uke') {
      const week = parseWeek(id)
      return week === null ? null : week.monday.slice(0, 7)
    }
  }
  return null
}

/** The stream's address for an old one (`pathname` under the site's `base`), or `null` for every other: the stream itself, its own files, a 404. */
export function movedTo(base: string, pathname: string): string | null {
  if (!pathname.startsWith(base)) return null
  const parts = pathname
    .slice(base.length)
    .split('/')
    .filter((part) => part !== '')
  const [first] = parts
  if (first === undefined || !Object.hasOwn(KINDS, first)) return null
  const type = KINDS[first] ?? null
  const month = monthOf(parts)
  const params = new URLSearchParams()
  if (month !== null) params.set('for', month)
  if (type !== null) params.set('type', type)
  const query = params.toString()
  return query === '' ? base : `${base}?${query}`
}
