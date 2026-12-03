// `runtime.ts` imports `cloudflare:workers`, which node cannot load, so it is not imported here: these tests hold what it is made of to
// what it promises. The binding it reads is the Worker's, and its reads (`readOr` over `stored.ts`) give the database's front page and terms
// where it has them, and the page's own words and no terms (`/ordliste` a 404) wherever it has not or cannot answer.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'

import { parseJsonc } from '@lmfaole/web/conventions'
import { readOr } from '@lmfaole/web/d1'
import { field, listOf } from '@lmfaole/web/json'
import { migratedSqlite, sqliteD1 as d1 } from '@lmfaole/web/testing'

import { type FrontPage, type GlossaryTerm, OWN_FRONT_PAGE, storedFrontPage, storedGlossary } from './stored.ts'

const MIGRATIONS = new URL('../../../../packages/db/site/migrations/', import.meta.url)
const WRANGLER = parseJsonc(readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8'))
const NOW = new Date('2026-11-25T12:00:00Z')

const sqlite = (migrated = true): DatabaseSync => migratedSqlite(MIGRATIONS, migrated)

/** The reads `currentFrontPage` and `currentGlossary` make, with the binding handed in instead of taken from the Worker's `env`. */
const currentFrontPage = (binding: unknown): Promise<FrontPage> =>
  readOr({ binding, what: 'site: the front page', ask: (db) => storedFrontPage(db, NOW), fallback: OWN_FRONT_PAGE })
const currentGlossary = (binding: unknown): Promise<GlossaryTerm[]> => readOr({ binding, what: 'site: the glossary', ask: storedGlossary, fallback: [] })

test('the binding runtime.ts reads (`SITE`) is the Worker’s D1 database `site`', () => {
  assert.deepEqual(
    listOf(field(WRANGLER, 'd1_databases'), { binding: 'string', database_name: 'string' })
      .filter((database) => database.binding === 'SITE')
      .map((database) => database.database_name),
    ['site'],
  )
})

test('without a binding, before the migration and with an empty database, the front page is its own words and there are no terms', async () => {
  for (const binding of [undefined, d1(sqlite(false)), d1(sqlite())]) {
    assert.deepEqual(await currentFrontPage(binding), OWN_FRONT_PAGE)
    assert.deepEqual(await currentGlossary(binding), [])
  }
})

test('what the database has is shown instead', async () => {
  const db = sqlite()
  db.exec(`INSERT INTO cv_person (id, navn) VALUES (1, 'Navn fra D1');
    INSERT INTO glossary_term (id, term, url) VALUES ('jokul', 'Jøkul', 'https://jokul.fremtind.no/');`)
  assert.equal((await currentFrontPage(d1(db))).owner.name, 'Navn fra D1')
  assert.deepEqual(
    (await currentGlossary(d1(db))).map((term) => term.term),
    ['Jøkul'],
  )
})
