// `runtime.ts` imports `cloudflare:workers`, which node cannot load, so it is not imported here: these tests hold what it is made of to what it
// promises. The binding it reads is the Worker's, and its read (`readOr` over `stored.ts`) gives the database's items where it has them, and none
// wherever it has not or cannot answer.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'

import { parseJsonc } from '@lmfaole/web/conventions'
import { readOr } from '@lmfaole/web/d1'
import { field, list } from '@lmfaole/web/json'
import { migratedSqlite, sqliteD1 as d1 } from '@lmfaole/web/testing'

import { type GithubItem, storedItems } from './stored.ts'
import { windowOf } from './stream.ts'

const MIGRATIONS = new URL('../../../../packages/db/site/migrations/', import.meta.url)
const WRANGLER: unknown = parseJsonc(readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8'))
const YEAR = windowOf(2025)

const sqlite = (migrated = true): DatabaseSync => migratedSqlite(MIGRATIONS, migrated)

/** The read `currentItems` makes, with the binding handed in instead of taken from the Worker's `env`. */
const currentItems = (binding: unknown): Promise<GithubItem[]> =>
  readOr({ binding, what: 'site: the items', ask: (db) => storedItems(db, YEAR.from, YEAR.to), fallback: [] })

test('the binding runtime.ts reads (`SITE`) is the Worker’s D1 database `site`', () => {
  assert.deepEqual(
    list(field(WRANGLER, 'd1_databases'))
      .filter((database) => field(database, 'binding') === 'SITE')
      .map((database) => [field(database, 'database_name'), field(database, 'database_id')]),
    [['site', 'e298167f-145e-41c9-ac11-0c74a80c6f43']],
  )
})

test('without a binding, before the migration and with an empty database, a year has no items', async () => {
  for (const binding of [undefined, d1(sqlite(false)), d1(sqlite())]) assert.deepEqual(await currentItems(binding), [])
})

test('what the database has is shown instead', async () => {
  const db = sqlite()
  db.prepare('INSERT INTO github_items (id, kind, repo, number, title, state, merged, created_at, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    1,
    'pr',
    'navikt/aksel',
    1798,
    'Ikon label og tekstendringer',
    'closed',
    1,
    Date.parse('2025-02-09T13:00:00Z') / 1000,
    null,
  )
  assert.deepEqual(
    (await currentItems(d1(db))).map((item) => item.href),
    ['https://github.com/navikt/aksel/pull/1798'],
  )
})
