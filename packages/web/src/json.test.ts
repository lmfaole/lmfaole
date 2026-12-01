// An app's reader of the unknown is the Workers' own (json.ts), not a copy.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import * as worker from '@lmfaole/worker/json'

import * as web from './json.ts'

test("the apps' reader is @lmfaole/worker's, every helper of it", () => {
  assert.deepEqual(Object.keys(web).toSorted(), Object.keys(worker).toSorted())
  for (const name of Object.keys(worker)) assert.equal(Reflect.get(web, name), Reflect.get(worker, name), name)
})
