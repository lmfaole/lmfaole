// `runtime.ts` imports `cloudflare:workers` and reads the Worker's cache, which node has neither of, so it is not imported here: these tests
// hold the Worker's `wrangler.jsonc` to what `runtime.ts` reads off its `env`. A setting is only one of ours where it is text (`own()`), so a
// var written as a number or a boolean would be dropped without a word; the relay is a service binding; made-up data is never the Worker's.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { webAnalyticsBeacon } from '@lmfaole/designsystem/lib/cloudflare'
import { parseJsonc } from '@lmfaole/web/conventions'

const WRANGLER = parseJsonc(readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8')) as {
  vars?: Record<string, unknown>
  services?: { binding: string; service: string }[]
}
const VARS = WRANGLER.vars ?? {}

test('every var is text, so `settings()` keeps it', () => {
  for (const [name, value] of Object.entries(VARS)) assert.equal(typeof value, 'string', name)
})

test('the switches runtime.ts reads are there, and are what it compares them with', () => {
  assert.ok(VARS['IMAGE_TRANSFORMS'] === '0' || VARS['IMAGE_TRANSFORMS'] === '1', 'IMAGE_TRANSFORMS is "0" or "1"')
  const token = VARS['CF_BEACON_TOKEN']
  assert.equal(typeof token, 'string')
  // Empty is no beacon; anything else must be a token the beacon takes, or the page would carry none without saying so.
  if (token !== '') assert.notEqual(webAnalyticsBeacon(String(token)), null)
})

test('made-up data is never the Worker’s: `MOCK_DATA` is only `.dev.vars`', () => {
  assert.equal('MOCK_DATA' in VARS, false)
})

test('the relay is the service binding `UPSTREAM`', () => {
  assert.deepEqual(
    WRANGLER.services?.filter((service) => service.binding === 'UPSTREAM').map((service) => service.service),
    ['medier-upstream'],
  )
})
