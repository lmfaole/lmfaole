import assert from 'node:assert/strict'
import type { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'

import { isMissingTable } from '@lmfaole/web/d1'
import { migratedSqlite, sqliteD1 as d1 } from '@lmfaole/web/testing'

import { itemOf, storedItems } from './stored.ts'

/** The database's own migrations, so the query is tried against the table as it is. */
const MIGRATIONS = new URL('../../../../packages/db/site/migrations/', import.meta.url)

const sqlite = (migrated = true): DatabaseSync => migratedSqlite(MIGRATIONS, migrated)
const at = (iso: string): number => Date.parse(iso) / 1000

const YEAR_2025 = [new Date('2025-01-01T00:00:00Z'), new Date('2026-01-01T00:00:00Z')] as const

/** As `workers/catalog` writes them: GitHub's id, `pr` or `issue`, GitHub's state, merged as 0 or 1, times in seconds. */
function seeded(): DatabaseSync {
  const db = sqlite()
  const items = db.prepare('INSERT INTO github_items (id, kind, repo, number, title, state, merged, created_at, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  items.run(1, 'pr', 'navikt/aksel', 1798, 'Ikon label og tekstendringer', 'closed', 1, at('2025-02-09T13:00:00Z'), at('2025-02-10T08:00:00Z'))
  items.run(2, 'issue', 'fremtind/jokul', 4100, 'Feil kontrast i knapp', 'open', 0, at('2025-06-01T09:00:00Z'), null)
  items.run(3, 'pr', 'fremtind/jokul', 4101, 'Fiks kontrasten', 'closed', 0, at('2025-06-01T10:00:00Z'), at('2025-06-03T10:00:00Z'))
  items.run(4, 'issue', 'navikt/aksel', 2000, 'Dokumentasjon mangler', 'closed', 0, at('2025-11-30T12:00:00Z'), at('2025-12-01T12:00:00Z'))
  // Another year, on each side of it.
  items.run(5, 'pr', 'lmfaole/lmfaole', 1, 'Første', 'closed', 1, at('2024-12-31T22:00:00Z'), at('2025-01-02T00:00:00Z'))
  items.run(6, 'pr', 'lmfaole/lmfaole', 2, 'Andre', 'open', 0, at('2026-01-01T00:00:00Z'), null)
  // A repository that is not one: it would change the address it goes into.
  items.run(7, 'pr', 'navikt/aksel/../../evil', 3, 'Ikke en adresse', 'open', 0, at('2025-03-01T00:00:00Z'), null)
  return db
}

test('before the migration the database cannot answer, and an empty one has nothing', async () => {
  await assert.rejects(storedItems(d1(sqlite(false)), ...YEAR_2025), (error) => isMissingTable(error))
  assert.deepEqual(await storedItems(d1(sqlite()), ...YEAR_2025), [])
})

test('a year is what was opened in it, newest first, one row per item, each with its address on GitHub', async () => {
  const items = await storedItems(d1(seeded()), ...YEAR_2025)
  assert.deepEqual(
    items.map((item) => [item.id, item.state, item.href]),
    [
      [4, 'closed', 'https://github.com/navikt/aksel/issues/2000'],
      [3, 'closed', 'https://github.com/fremtind/jokul/pull/4101'],
      [2, 'open', 'https://github.com/fremtind/jokul/issues/4100'],
      [1, 'merged', 'https://github.com/navikt/aksel/pull/1798'],
    ],
  )
  assert.deepEqual(items.at(-1), {
    id: 1,
    kind: 'pr',
    repo: 'navikt/aksel',
    number: 1798,
    title: 'Ikon label og tekstendringer',
    state: 'merged',
    href: 'https://github.com/navikt/aksel/pull/1798',
    openedAt: '2025-02-09T13:00:00.000Z',
    closedAt: '2025-02-10T08:00:00.000Z',
  })
  assert.equal(items.find((item) => item.id === 2)?.closedAt, null)
})

test('a row that cannot make an address, or is not a pull request or an issue, is left out', () => {
  const row = { id: 1, kind: 'pr', repo: 'navikt/aksel', number: 1, title: 'Tittel', state: 'open', merged: 0, created_at: 1, closed_at: null }
  assert.notEqual(itemOf(row), null)
  for (const change of [
    { repo: 'navikt/aksel/pull' },
    { repo: 'https://evil.example/x' },
    { repo: 'aksel' },
    { kind: 'discussion' },
    { number: 0 },
    { number: 1.5 },
    { title: '' },
    { created_at: null },
    { id: 'x' },
  ])
    assert.equal(itemOf({ ...row, ...change }), null, JSON.stringify(change))
})

test('only a pull request is merged; a merged one is never open, and an open one has no closing time', () => {
  const row = { id: 1, kind: 'issue', repo: 'a/b', number: 1, title: 'T', state: 'closed', merged: 1, created_at: 1, closed_at: 2 }
  assert.equal(itemOf(row)?.state, 'closed')
  assert.equal(itemOf({ ...row, kind: 'pr', state: 'open' })?.state, 'merged')
  assert.equal(itemOf({ ...row, state: 'open', merged: 0 })?.closedAt, null)
})
