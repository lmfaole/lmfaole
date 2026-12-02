/**
 * What `/jobb/` reads from the D1 database `site` (through `@lmfaole/web/d1`): the pull requests and issues the owner opened on GitHub in one year, as
 * `workers/catalog` keeps them in `github_items` (one row per item, its key GitHub's own id). Only the columns the page shows are named, and a row that cannot
 * make a GitHub address is left out: `repo` goes into a URL, so it is held to the same pattern as `apps/forside`'s before it does. Pure but for the database;
 * it never writes and never asks GitHub.
 */

import { type Database, num, readAll, type Row, str } from '@lmfaole/web/d1'

/** More than a year has ever had; a year past it shows its newest this many, so a page stays within what a reader scrolls and a Worker draws. */
export const YEAR_LIMIT = 1000

export const SQL = {
  /** What the owner opened from `?` up to `?` (seconds), newest first; the id breaks a tie, so the order is the same on every read. */
  year: `SELECT id, kind, repo, number, title, state, merged, created_at, closed_at FROM github_items
    WHERE created_at >= ? AND created_at < ? ORDER BY created_at DESC, id DESC LIMIT ${YEAR_LIMIT}`,
} as const

/** A pull request or an issue the owner opened, with its address on GitHub. */
export interface GithubItem {
  /** GitHub's id of it: stable, so it is the row's anchor. */
  id: number
  kind: 'pr' | 'issue'
  /** `owner/name`. */
  repo: string
  number: number
  title: string
  /** `merged` is a pull request's only; a closed one that was not merged is `closed`. */
  state: 'open' | 'merged' | 'closed'
  /** `https://github.com/<repo>/pull|issues/<number>`. */
  href: string
  /** When it was opened (ISO). */
  openedAt: string
  /** When it was closed or merged (ISO); none while it is open. */
  closedAt: string | null
}

/** A repository's full name as GitHub writes it, and nothing that could change the address it goes into (`apps/forside/src/lib/stored.ts`). */
export const REPO = /^[\w.-]+\/[\w.-]+$/u

const iso = (seconds: number): string => new Date(seconds * 1000).toISOString()

const kindOf = (value: unknown): GithubItem['kind'] | null => {
  const kind = str(value)
  return kind === 'pr' || kind === 'issue' ? kind : null
}

const repoOf = (value: unknown): string | null => {
  const repo = str(value)
  return repo !== null && REPO.test(repo) ? repo : null
}

/** An item's number on GitHub: a whole number above 0. */
const numberOf = (value: unknown): number | null => {
  const number = num(value)
  return number !== null && Number.isInteger(number) && number > 0 ? number : null
}

/** GitHub's state, and whether the catalog saw it merged; only a pull request is. */
function stateOf(kind: GithubItem['kind'], row: Row): GithubItem['state'] {
  if (kind === 'pr' && num(row['merged']) === 1) return 'merged'
  return str(row['state']) === 'open' ? 'open' : 'closed'
}

/** The item of a row, or none where the row cannot make one (an unknown kind, a repository or number that is not one). */
export function itemOf(row: Row): GithubItem | null {
  const id = num(row['id'])
  const kind = kindOf(row['kind'])
  const repo = repoOf(row['repo'])
  const number = numberOf(row['number'])
  const title = str(row['title'])
  const created = num(row['created_at'])
  if (id === null || kind === null || repo === null || number === null || title === null || created === null) return null
  const state = stateOf(kind, row)
  const closed = state === 'open' ? null : num(row['closed_at'])
  return {
    id,
    kind,
    repo,
    number,
    title,
    state,
    href: `https://github.com/${repo}/${kind === 'pr' ? 'pull' : 'issues'}/${number}`,
    openedAt: iso(created),
    closedAt: closed === null ? null : iso(closed),
  }
}

/** The items of the rows, in their order, without those that cannot make an address. */
export const itemsOf = (rows: readonly Row[]): GithubItem[] => rows.flatMap((row) => itemOf(row) ?? [])

/** What the owner opened in `[from, to)`, newest first. Throws where the database cannot answer (the table is not there yet). */
export async function storedItems(db: Database, from: Date, to: Date): Promise<GithubItem[]> {
  const [rows = []] = await readAll(db, [{ sql: SQL.year, params: [Math.floor(from.getTime() / 1000), Math.floor(to.getTime() / 1000)] }])
  return itemsOf(rows)
}
