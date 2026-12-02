import { strict as assert } from 'node:assert'
import { test } from 'node:test'

import { movedTo } from './media.ts'

const B = '/medier/'

test('the pages of each medium lead to its stream, of this month', () => {
  assert.equal(movedTo(B, '/medier/musikk/'), '/medier/?type=musikk')
  assert.equal(movedTo(B, '/medier/musikk'), '/medier/?type=musikk')
  assert.equal(movedTo(B, '/medier/film/historikk/'), '/medier/?type=film')
  assert.equal(movedTo(B, '/medier/tv/maned/'), '/medier/?type=tv')
  assert.equal(movedTo(B, '/medier/spill/onskeliste/'), '/medier/?type=spill')
  assert.equal(movedTo(B, '/medier/spill/profil/'), '/medier/?type=spill')
})

test('a page of one thing leads to its kind; a person, and film and TV together, to every kind', () => {
  assert.equal(movedTo(B, '/medier/musikk/radiohead/'), '/medier/?type=musikk')
  assert.equal(movedTo(B, '/medier/musikk/album/radiohead-ok-computer/'), '/medier/?type=musikk')
  assert.equal(movedTo(B, '/medier/musikk/spor/radiohead-airbag/'), '/medier/?type=musikk')
  assert.equal(movedTo(B, '/medier/film/heat-1995/'), '/medier/?type=film')
  assert.equal(movedTo(B, '/medier/tv/andor/'), '/medier/?type=tv')
  assert.equal(movedTo(B, '/medier/spill/753640/prestasjoner/'), '/medier/?type=spill')
  assert.equal(movedTo(B, '/medier/spill/retro/1234/'), '/medier/?type=spill')
  assert.equal(movedTo(B, '/medier/personer/287-brad-pitt/'), '/medier/')
  assert.equal(movedTo(B, '/medier/film-og-tv/'), '/medier/')
  assert.equal(movedTo(B, '/medier/film-og-tv/heat/'), '/medier/')
})

test("a month's page leads to that month, and a week's to the month its Monday is in", () => {
  assert.equal(movedTo(B, '/medier/musikk/maned/2026-11/'), '/medier/?for=2026-11&type=musikk')
  assert.equal(movedTo(B, '/medier/film/maned/2025-03'), '/medier/?for=2025-03&type=film')
  assert.equal(movedTo(B, '/medier/tv/uke/2026-49/'), '/medier/?for=2026-11&type=tv')
  // Week 1 of 2026 begins on Monday 29 December 2025.
  assert.equal(movedTo(B, '/medier/musikk/uke/2026-01/'), '/medier/?for=2025-12&type=musikk')
  assert.equal(movedTo(B, '/medier/film-og-tv/maned/2026-10/'), '/medier/?for=2026-10')
  assert.equal(movedTo(B, '/medier/film/maned/2026-13/'), '/medier/?type=film')
})

test("the shared pages of before were the music's", () => {
  assert.equal(movedTo(B, '/medier/historikk/'), '/medier/?type=musikk')
  assert.equal(movedTo(B, '/medier/uke/2026-47/'), '/medier/?for=2026-11&type=musikk')
  assert.equal(movedTo(B, '/medier/maned/2026-11'), '/medier/?for=2026-11&type=musikk')
})

test('the stream, its own files, an unknown address and another app are left alone', () => {
  for (const path of [
    '/medier/',
    '/medier',
    '/medier/offline/',
    '/medier/sw.js',
    '/medier/_astro/x.js',
    '/medier/ukjent/',
    '/medier/api/now/',
    '/musikk/',
    '/medierx/musikk/',
  ])
    assert.equal(movedTo(B, path), null, path)
})
