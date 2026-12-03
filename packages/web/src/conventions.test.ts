// `./conventions` is the apps' way in to `@lmfaole/worker/conventions`; it must hand on the very same rules, not a copy that could drift.
// The rules themselves are tested in packages/worker/src/conventions.test.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import * as worker from '@lmfaole/worker/conventions'

import * as web from './conventions.ts'

test('the conventions are the Workers’ own, not a copy', () => {
  assert.deepEqual(Object.keys(web).toSorted(), ['COMPATIBILITY_DATE', 'ZONE', 'allowedRoutes', 'parseJsonc', 'wranglerProblems'])
  const theirs = new Map(Object.entries(worker))
  for (const [name, rule] of Object.entries(web)) assert.equal(rule, theirs.get(name), name)
})
