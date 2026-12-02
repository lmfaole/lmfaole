import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { SETTINGS } from './settings.ts'

test('the workflow hands the deploy every GitHub secret, and no secret of the Worker', () => {
  const workflow = readFileSync(new URL('../../../../.github/workflows/medier.yml', import.meta.url), 'utf8')
  for (const setting of SETTINGS) assert.match(workflow, new RegExp(`\\bsecrets\\.${setting.name}\\b`, 'u'), setting.name)
  assert.doesNotMatch(workflow, /WORKER_SECRETS/u)
})
