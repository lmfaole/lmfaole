import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { cacheableRequest } from './page-cache.ts'

test('a GET of a page under the base is kept, with its query; built files, other methods and other paths are not', () => {
  for (const path of ['/medier/', '/medier/?for=2026-10&type=film', '/medier/offline/'])
    assert.ok(cacheableRequest('GET', new URL(path, 'https://x').pathname, '/medier/'), path)
  assert.ok(!cacheableRequest('POST', '/medier/', '/medier/'))
  assert.ok(!cacheableRequest('HEAD', '/medier/', '/medier/'))
  assert.ok(!cacheableRequest('GET', '/medier/_astro/page.js', '/medier/'))
  assert.ok(!cacheableRequest('GET', '/medier/sw.js', '/medier/'))
  assert.ok(!cacheableRequest('GET', '/medier/manifest.webmanifest', '/medier/'))
  assert.ok(!cacheableRequest('GET', '/annet/', '/medier/'))
})
