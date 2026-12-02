import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { parseEnvFile, plan, SETTINGS } from './settings.ts'

test('an env file is read as the sync tools write it', () => {
  const values = parseEnvFile('# keys\nCLOUDFLARE_API_TOKEN=abc\nexport CLOUDFLARE_ACCOUNT_ID="c1d"\n  \nBROKEN LINE\nEMPTY=\n')
  assert.deepEqual(
    [...values],
    [
      ['CLOUDFLARE_API_TOKEN', 'abc'],
      ['CLOUDFLARE_ACCOUNT_ID', 'c1d'],
      ['EMPTY', ''],
    ],
  )
})

test('push sets what it finds and names what it lacks; nothing else in the files is taken', () => {
  const { set, missing } = plan(
    SETTINGS,
    new Map([
      ['CLOUDFLARE_API_TOKEN', 't'],
      ['LASTFM_API_KEY', 'not ours any more'],
      ['CLOUDFLARE_ACCOUNT_ID', ''],
    ]),
  )
  assert.deepEqual(
    set.map(({ setting, value }) => [setting.name, value]),
    [['CLOUDFLARE_API_TOKEN', 't']],
  )
  assert.deepEqual(
    missing.map((setting) => setting.name),
    ['CLOUDFLARE_ACCOUNT_ID'],
  )
})

test('the site has no key of its own: the only settings are the two Cloudflare secrets the deploy uses', () => {
  assert.deepEqual(
    SETTINGS.map((setting) => [setting.name, setting.where]),
    [
      ['CLOUDFLARE_API_TOKEN', 'github'],
      ['CLOUDFLARE_ACCOUNT_ID', 'github'],
    ],
  )
})
