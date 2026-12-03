// `content.ts` is read through Vite (`import.meta.glob`, `astro:assets`), which node has not got, so it is not imported here: these tests
// hold `content/` to what its globs take. A folder without `presentasjon.json` is no talk, and a picture the glob does not match is dropped
// from the slide without a word, so each one a slide names must be a file in the talk's `bilder/` with an ending the glob takes.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

import type { Deck, Slide } from './deck.ts'

const CONTENT = new URL('../../content/', import.meta.url)
const SLUGS = readdirSync(CONTENT, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? [entry.name] : []))

/** The endings of `content.ts`'s picture glob, read off its source, so this test follows the glob. */
const ENDINGS = /bilder\/\*\.\{([^}]+)\}/u.exec(readFileSync(new URL('content.ts', import.meta.url), 'utf8'))?.[1]?.split(',') ?? []

/** A talk's deck, as `content.ts`'s glob reads it: `scripts/check.py` holds the file to `presentasjon.schema.json`, so it is not checked twice. */
const deckOf = (slug: string): Deck => JSON.parse(readFileSync(new URL(`${slug}/presentasjon.json`, CONTENT), 'utf8'))

/** That a picture a slide shows is a file in the talk's bilder/ that the glob takes, with words for it. */
function assertPicture(slug: string, slide: Slide, picture: NonNullable<Slide['pictures']>[number]): void {
  const where = `${slug}, slide ${slide.n}: ${picture.file}`
  assert.match(picture.file, /^bilder\/[^/]+$/u, where)
  assert.ok(ENDINGS.includes(picture.file.split('.').at(-1) ?? ''), `${where}: the glob does not take its ending`)
  assert.ok(existsSync(new URL(`${slug}/${picture.file}`, CONTENT)), `${where}: no such file`)
  if (picture.decorative !== true) assert.notEqual(picture.alt.trim(), '', `${where}: no alt text`)
}

test('every folder of content/ is a talk, with a slug that is an address', () => {
  assert.ok(SLUGS.length > 0)
  for (const slug of SLUGS) {
    assert.ok(existsSync(new URL(`${slug}/presentasjon.json`, CONTENT)), `${slug} has no presentasjon.json`)
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/u)
  }
})

test('every picture a slide shows is a file in the talk’s bilder/ that the glob takes, with words for it', () => {
  assert.ok(ENDINGS.length > 0, 'the picture glob of content.ts was not found')
  for (const slug of SLUGS) {
    for (const slide of deckOf(slug).slides) {
      for (const picture of slide.pictures ?? []) assertPicture(slug, slide, picture)
    }
  }
})
