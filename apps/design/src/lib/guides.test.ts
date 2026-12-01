import { strict as assert } from 'node:assert'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { SECTIONS } from './guides.ts'

const root = join(import.meta.dirname, '..', 'content', 'guides')
const guide = (section: string, slug: string): string => readFileSync(join(root, section, `${slug}.mdx`), 'utf8')

test('every guide on disk has its place in a section, and every place has its guide', () => {
  const onDisk = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((section) => readdirSync(join(root, section.name)).map((file) => `${section.name}/${file.replace(/\.mdx$/, '')}`))
    .toSorted()
  const placed = SECTIONS.flatMap(({ slug, guides }) => guides.map((name) => `${slug}/${name}`)).toSorted()
  assert.deepEqual(onDisk, placed)
})

test('a guide starts at h2: its title is the page header', () => {
  for (const { slug, guides } of SECTIONS) for (const name of guides) assert.doesNotMatch(guide(slug, name), /^# /m, `${slug}/${name}`)
})

test('nothing of Storybook is left in a guide', () => {
  for (const { slug, guides } of SECTIONS)
    for (const name of guides) assert.doesNotMatch(guide(slug, name), /@storybook|<Meta\b|\?path=\/docs\/|sb-unstyled|className=/, `${slug}/${name}`)
})

// The numbers are checked in the design system (`theme-contrast.test.ts`, `light-rules.test.ts`); these are the words the guides use for them.
test('the guides say what the design system checks', () => {
  assert.match(guide('foundations', 'light-and-shadow'), /## \d+\. Where the light goes/)
  assert.match(guide('foundations', 'tokens'), /36 and 24 %/)
})
