// The databases the site reads are the activity Worker's, under the bindings `runtime.ts` looks them up by, and a time floored to a step
// makes one query (and so one kept answer) of the whole step.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { parseJsonc } from '@lmfaole/web/conventions'

import { DATABASES, floorTo } from './d1.ts'

type Databases = { d1_databases?: { binding: string; database_name: string; database_id: string }[] }

const databasesOf = (file: URL): Databases['d1_databases'] => (parseJsonc(readFileSync(file, 'utf8')) as Databases).d1_databases ?? []
const SITE = databasesOf(new URL('../../wrangler.jsonc', import.meta.url))
const ACTIVITY = databasesOf(new URL('../../../../workers/activity/wrangler.jsonc', import.meta.url))

test('each database is bound in the Worker, as the same database the activity Worker fills', () => {
  for (const binding of Object.values(DATABASES)) {
    const own = SITE?.find((database) => database.binding === binding)
    assert.ok(own !== undefined, `${binding} is not bound`)
    const filled = ACTIVITY?.find((database) => database.binding === binding)
    assert.deepEqual(own && { name: own.database_name, id: own.database_id }, filled && { name: filled.database_name, id: filled.database_id }, binding)
  }
})

test('a time floored to a step is the step’s start for the whole step', () => {
  assert.equal(floorTo(7_200, 3_600), 7_200)
  assert.equal(floorTo(10_799, 3_600), 7_200)
  assert.equal(floorTo(10_800, 3_600), 10_800)
  assert.equal(floorTo(59, 60), 0)
})
