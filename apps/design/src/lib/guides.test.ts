import { strict as assert } from 'node:assert'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { guideKey, navGroups, neighbours, SECTIONS } from './guides.ts'

const root = join(import.meta.dirname, '..', 'content', 'guides')
const guide = (section: string, slug: string): string => readFileSync(join(root, section, `${slug}.mdx`), 'utf8')

test('every guide on disk has its place in a section, and every place has its guide', () => {
  const onDisk = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((section) => readdirSync(join(root, section.name)).map((file) => `${section.name}/${file.replace(/\.mdx$/u, '')}`))
    .toSorted()
  const placed = SECTIONS.flatMap(({ slug, guides }) => guides.map((name) => `${slug}/${name}`)).toSorted()
  assert.deepEqual(onDisk, placed)
})

test('a guide starts at h2: its title is the page header', () => {
  for (const { slug, guides } of SECTIONS) for (const name of guides) assert.doesNotMatch(guide(slug, name), /^# /mu, `${slug}/${name}`)
})

test('nothing of Storybook is left in a guide', () => {
  for (const { slug, guides } of SECTIONS)
    for (const name of guides) assert.doesNotMatch(guide(slug, name), /@storybook|<Meta\b|\?path=\/docs\/|sb-unstyled|className=/u, `${slug}/${name}`)
})

// The numbers are checked in the design system (`theme-contrast.test.ts`, `light-rules.test.ts`); these are the words the guides use for them.
test('the guides say what the design system checks', () => {
  assert.match(guide('foundations', 'light-and-shadow'), /## \d+\. Where the light goes/u)
  assert.match(guide('foundations', 'tokens'), /36 and 24 %/u)
})

test('a guide leads to the one before and after it in its section, and no further', () => {
  assert.deepEqual(neighbours('start', 'welcome'), { next: 'status-and-contributing' })
  assert.deepEqual(neighbours('foundations', 'icons'), { previous: 'tokens', next: 'typography' })
  assert.deepEqual(neighbours('engineering', 'accessibility-testing'), { previous: 'performance-and-sustainability' })
  assert.deepEqual(neighbours('start', 'nowhere'), {})
})

test('the menu has every guide, in its section, by its title, and marks only the current one', () => {
  const titles = new Map(SECTIONS.flatMap(({ slug, guides }) => guides.map((name) => [guideKey(slug, name), name.toUpperCase()] as const)))
  const groups = navGroups(titles, '/design/', { current: 'foundations/icons' })
  assert.deepEqual(
    groups.map((group) => group.label),
    SECTIONS.map((section) => section.label),
  )
  const items = groups.flatMap((group) => group.items)
  assert.equal(items.length, titles.size)
  assert.deepEqual(
    items.filter((item) => item.current),
    [{ href: '/design/foundations/icons/', label: 'ICONS', current: true }],
  )
  assert.throws(() => navGroups(new Map(), '/design/'), /no title/u)
})

test('with the catalogue, the menu has the component groups after Foundations, never marked, and the patterns after their guides', () => {
  const titles = new Map(SECTIONS.flatMap(({ slug, guides }) => guides.map((name) => [guideKey(slug, name), name] as const)))
  const catalogue = { groups: [{ label: 'Actions', slug: 'actions' }], patterns: [{ label: 'NavBar', slug: 'nav-bar' }] }
  const groups = navGroups(titles, '/design/', { current: 'patterns/nav-bar', catalogue })
  const labels = groups.map((group) => group.label)
  assert.equal(labels[labels.indexOf('Foundations') + 1], 'Components')
  assert.deepEqual(groups.find((group) => group.label === 'Components')?.items, [{ href: '/design/components/#actions', label: 'Actions', current: false }])
  const patterns = groups.find((group) => group.label === SECTIONS.find((section) => section.slug === 'patterns')?.label)?.items ?? []
  assert.deepEqual(patterns.at(-1), { href: '/design/patterns/nav-bar/', label: 'NavBar', current: true })
  assert.deepEqual(
    groups.flatMap((group) => group.items).filter((item) => item.current),
    [{ href: '/design/patterns/nav-bar/', label: 'NavBar', current: true }],
  )
})
