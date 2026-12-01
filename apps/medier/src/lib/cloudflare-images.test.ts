// The zone's Image Transformations as `image-sources.ts` is handed them: none while `IMAGE_TRANSFORMS` is off, and never a picture the zone cannot make.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { cloudflareImages } from './cloudflare-images.ts'
import { sourcesOf } from './image-sources.ts'

const COVER = 'https://lastfm.freetls.fastly.net/i/u/300x300/x.jpg'

test('off, there is no transform, and the pictures are the sources’ own', () => {
  assert.equal(cloudflareImages(false), null)
  assert.deepEqual(
    sourcesOf(COVER, cloudflareImages(false)).map((source) => source.src),
    sourcesOf(COVER).map((source) => source.src),
  )
})

test('on, a width is made by the zone, scaled down only, in the format the browser takes best', () => {
  const transform = cloudflareImages(true)
  assert.ok(transform !== null)
  assert.equal(transform(COVER, 174), `/cdn-cgi/image/width=174,fit=scale-down,format=auto/${COVER}`)
  assert.equal(transform('/medier/mock/cover.jpg', 64), '/cdn-cgi/image/width=64,fit=scale-down,format=auto/medier/mock/cover.jpg')
})

test('on, what the zone cannot make is no transform, so the source’s own picture is used', () => {
  const transform = cloudflareImages(true)
  assert.ok(transform !== null)
  assert.equal(transform('data:image/png;base64,AAAA', 64), null)
  assert.equal(transform('https://example.org/logo.svg', 64), null)
  assert.equal(transform(`/cdn-cgi/image/width=64/${COVER}`, 128), null)
})
