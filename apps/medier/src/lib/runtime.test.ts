// `runtime.ts` imports `cloudflare:workers`, which node has not got, so it is not imported here: these tests hold the Worker's `wrangler.jsonc` to what
// `runtime.ts` and the middleware read off its `env`. The site is a reader of D1 and nothing else: no service binding (the relay is not asked), no key, no
// username, only the three databases, the pages' rate limit and the beacon's token.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { webAnalyticsBeacon } from '@lmfaole/designsystem/lib/cloudflare'
import { parseJsonc } from '@lmfaole/web/conventions'
import { field, isFields, list, text } from '@lmfaole/web/json'

const WRANGLER: unknown = parseJsonc(readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8'))
const VARS = field(WRANGLER, 'vars')
const names = (key: string, name: string): string[] => list(field(WRANGLER, key)).map((entry) => text(field(entry, name)) ?? '')

test('the one var is the beacon’s token, as text: empty is no beacon, anything else a token the beacon takes', () => {
  assert.ok(isFields(VARS))
  assert.deepEqual(Object.keys(VARS), ['CF_BEACON_TOKEN'])
  const token = field(VARS, 'CF_BEACON_TOKEN')
  assert.equal(typeof token, 'string')
  if (token !== '') assert.notEqual(webAnalyticsBeacon(String(token)), null)
})

test('the bindings are the activity Worker’s three databases and the pages’ rate limit, and no service', () => {
  assert.deepEqual(names('d1_databases', 'binding').toSorted(), ['GAMES', 'MUSIC', 'WATCHING'])
  assert.deepEqual(names('ratelimits', 'name'), ['LIMITER'])
  assert.equal(field(WRANGLER, 'services'), undefined)
})
