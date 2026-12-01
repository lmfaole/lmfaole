// The page's own words and addresses: each page's head is its own, and the links to the other apps are the paths those apps are served at.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

import { BIO, NAME, OWNER, PROFILE, ROLE, pageHead, type PagePath } from './profile.ts'

const PATHS = ['/', '/kilder', '/ordliste'] as const satisfies readonly PagePath[]

/** An app's base, as its `astro.config.ts` gives it to `appConfig`. */
const baseOf = (app: string): string | undefined =>
  /base: '([^']+)'/.exec(readFileSync(new URL(`../../../${app}/astro.config.ts`, import.meta.url), 'utf8'))?.[1]

test('the owner is the page’s own name and role, and the front page’s head is the name and the bio', () => {
  assert.deepEqual(OWNER, { name: NAME, role: ROLE })
  assert.deepEqual(pageHead('/'), { path: '/', title: NAME, description: BIO })
})

test('each page has a head of its own, and a page in src/pages to wear it', () => {
  const heads = PATHS.map((path) => pageHead(path))
  assert.deepEqual(
    heads.map((head) => head.path),
    PATHS,
  )
  assert.equal(new Set(heads.map((head) => head.title)).size, PATHS.length)
  for (const head of heads) {
    assert.notEqual(head.description.trim(), '', head.path)
    const file = head.path === '/' ? 'index' : head.path.slice(1)
    assert.ok(existsSync(new URL(`../pages/${file}.astro`, import.meta.url)), `${head.path} has no page`)
  }
})

test('the CV and the talks are linked at the paths their apps are served at, on this origin', () => {
  assert.equal(PROFILE.cv, `${baseOf('cv')}/`)
  assert.equal(PROFILE.presentations, `${baseOf('presentasjoner')}/`)
  assert.equal(new URL(PROFILE.url).origin, 'https://lmfaole.party')
})
