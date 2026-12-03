// `runtime.ts` imports `cloudflare:workers`, which node cannot load, so it is not imported here: these tests hold what it is made of to
// what it promises. The binding it reads is the Worker's, and the read it makes (`readOr` over `storedCv`, then the snapshot) gives the
// database's CV where it has one and the checked-in snapshot wherever it has not or cannot answer.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'

import { parseJsonc } from '@lmfaole/web/conventions'
import { readOr } from '@lmfaole/web/d1'
import { field, listOf } from '@lmfaole/web/json'
import { migratedSqlite, sqliteD1 as d1 } from '@lmfaole/web/testing'

import SNAPSHOT from '../data/cv.json' with { type: 'json' }
import type { Cv } from './cv.ts'
import { storedCv } from './stored.ts'

const MIGRATIONS = new URL('../../../../packages/db/site/migrations/', import.meta.url)
const WRANGLER = parseJsonc(readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8'))

const sqlite = (migrated = true): DatabaseSync => migratedSqlite(MIGRATIONS, migrated)

/** The read `currentCv` makes, with the binding handed in instead of taken from the Worker's `env`. */
const currentCv = async (binding?: unknown): Promise<Cv> => (await readOr({ binding, what: 'site: the CV', ask: storedCv, fallback: null })) ?? SNAPSHOT

test('the binding runtime.ts reads (`SITE`) is the Worker’s D1 database `site`', () => {
  assert.deepEqual(
    listOf(field(WRANGLER, 'd1_databases'), { binding: 'string', database_name: 'string' })
      .filter((database) => database.binding === 'SITE')
      .map((database) => database.database_name),
    ['site'],
  )
})

test('without a binding, before the migration and with no CV in the database, the page is the snapshot', async () => {
  assert.equal(await currentCv(), SNAPSHOT)
  // Not a database at all (a binding of another kind under the name) is the same as none.
  assert.equal(await currentCv({ fetch: () => null }), SNAPSHOT)
  assert.equal(await currentCv(d1(sqlite(false))), SNAPSHOT)
  assert.equal(await currentCv(d1(sqlite())), SNAPSHOT)
})

test('a CV in the database is shown instead of the snapshot', async () => {
  const db = sqlite()
  db.exec(`INSERT INTO cv_person (id, navn, tittel, arbeidsgiver, sted) VALUES (1, 'Navn fra D1', 'Utvikler', 'Fremtind', 'Oslo');
    INSERT INTO cv_employer (id, navn, sted) VALUES (1, 'Fremtind', 'Oslo');
    INSERT INTO cv_position (id, arbeidsgiver_id, fra, til, aar, tittel) VALUES (1, 1, '2024-05-01', NULL, 2024, 'Frontend-utvikler');`)
  const cv = await currentCv(d1(db))
  assert.notEqual(cv, SNAPSHOT)
  assert.equal(cv.person?.navn, 'Navn fra D1')
  assert.deepEqual(
    cv.employers.map((employer) => employer.navn),
    ['Fremtind'],
  )
})
