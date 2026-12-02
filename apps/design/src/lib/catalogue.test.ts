import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { bareImports, modules, readCatalogue, serverDependencies } from '../integrations/catalogue.ts'
import { catalogueNav, componentPath, firstSentence, lifted, groupOf, groupsOf, patternReason, sendable, storyTitle, WITHOUT_STORY } from './catalogue.ts'
import { SECTIONS } from './guides.ts'

const catalogue = readCatalogue()

test('each criterion of a pattern, and what is not one', () => {
  assert.match(patternReason('return <main id="innhold">{children}</main>') ?? '', /<main>/u)
  assert.match(patternReason('<nav className="fixed inset-x-0 bottom-0">') ?? '', /edge of the screen/u)
  assert.match(patternReason('import { usePlayer } from "../lib/use-player"') ?? '', /one player/u)
  assert.match(patternReason('import { usePlayer } from "../../lib/use-player"') ?? '', /one player/u, 'from a component in its own folder')
  assert.match(patternReason('', 'Patterns/Error pages/NotFound') ?? '', /whole page/u)
  assert.equal(patternReason('<div className="fixed inset-0">'), undefined)
  assert.equal(patternReason('<button>', 'Components/Actions/Button'), undefined)
})

// The list is computed; holding it here means a component that starts or stops being a pattern is seen in the diff of this test.
test('the patterns, as the catalogue decides them', () => {
  const patterns = catalogue.pages.filter((page) => page.pattern !== undefined).map((page) => page.name)
  assert.deepEqual(patterns, [
    'PageLayout',
    'NavBar',
    'SideNav',
    'PodcastPlayer',
    'PlayButton',
    'ChapterList',
    'Transcript',
    'ErrorPage',
    'NotFoundPage',
    'ServerErrorPage',
    'NowPlaying',
  ])
})

test('every component has one page, and every address is its own', () => {
  const names = catalogue.pages.flatMap((page) => page.components)
  assert.equal(new Set(names).size, names.length)
  assert.deepEqual(new Set(names), new Set(catalogue.components.map((component) => component.name)))
  const paths = catalogue.pages.map(componentPath)
  assert.equal(new Set(paths).size, paths.length)
  const guides = new Set(SECTIONS.flatMap((section) => section.guides.map((slug) => `${section.slug}/${slug}/`)))
  for (const path of paths) assert.ok(!guides.has(path), `${path} is a guide's address`)
})

test('the groups come in the stories’ order, the ones without a story last', () => {
  const groups = groupsOf(catalogue.pages).map((group) => group.label)
  assert.equal(new Set(groups).size, groups.length)
  if (groups.includes(WITHOUT_STORY)) assert.equal(groups.at(-1), WITHOUT_STORY)
  assert.equal(groupOf('Components/Actions/Button'), 'Actions')
  assert.equal(groupOf('Overview'), 'Overview')
})

test('what a page says of a component, and what it sends of an example', () => {
  assert.equal(firstSentence('A button. It is pressed.'), 'A button.')
  assert.equal(firstSentence('v1.2 is out'), 'v1.2 is out')
  assert.deepEqual(sendable({ label: 'Lagre', count: 2, on: true, items: [{ a: 1 }], onClick: () => {}, gone: undefined, when: new Date(0) }), {
    label: 'Lagre',
    count: 2,
    on: true,
    items: [{ a: 1 }],
  })
  assert.equal(storyTitle('InAForm'), 'In a form')
  assert.equal(storyTitle('Default'), 'Default')
  assert.equal(storyTitle('WithURLs'), 'With URLs')
})

test('the prose of a story starts its outline at the first level, and its code is left alone', () => {
  assert.equal(lifted('### Use it when\n\ntext\n\n#### More\n\n```sh\n### a comment\n```'), '# Use it when\n\ntext\n\n## More\n\n```sh\n### a comment\n```')
  assert.equal(lifted('no heading'), 'no heading')
})

test('the menu has every pattern, and no group is empty', () => {
  const nav = catalogueNav(catalogue.pages)
  assert.equal(nav.patterns.length, catalogue.pages.filter((page) => page.pattern !== undefined).length)
  for (const group of groupsOf(catalogue.pages)) assert.ok(group.pages.length > 0)
  assert.ok(nav.groups.length > 5)
})

// A guide links to the portal's pages relatively (`../../components/`), so a page that moves or a component that is renamed leaves a link
// to nowhere; the pages are the guides', the catalogue's and the few the app writes itself.
test('every relative link in a guide reaches a page the portal builds', () => {
  const root = join(import.meta.dirname, '..', 'content', 'guides')
  const built = new Set([
    '/design/',
    '/design/components/',
    '/design/manifests/components.json',
    ...SECTIONS.flatMap((section) => section.guides.map((slug) => `/design/${section.slug}/${slug}/`)),
    ...catalogue.pages.map((page) => `/design/${componentPath(page)}`),
  ])
  for (const section of SECTIONS)
    for (const slug of section.guides) {
      const text = readFileSync(join(root, section.slug, `${slug}.mdx`), 'utf8')
      for (const [, link] of text.matchAll(/\]\((\.{1,2}\/[^)\s#]*)/gu)) {
        const target = new URL(link ?? '', `https://lmfaole.party/design/${section.slug}/${slug}/`).pathname
        assert.ok(built.has(target), `${section.slug}/${slug} links to ${link}, which is no page`)
      }
    }
})

// The pages read `CATALOGUE` from this source; a module that says `undefined` (a name that no longer means the data) fails here, not in dev.
test('the virtual module carries the catalogue', () => {
  const source = modules(catalogue)['virtual:catalogue'] ?? ''
  const prefix = 'export const CATALOGUE = '
  assert.ok(source.startsWith(prefix))
  assert.deepEqual(JSON.parse(source.slice(prefix.length)), JSON.parse(JSON.stringify(catalogue)))
})

test('the packages a source imports at run time', () => {
  const source = [
    'import { useId } from "react"',
    'import type { Meta } from "@storybook/react-vite"',
    'import {\n  scaleLinear,\n} from "@tanstack/charts/scales/linear"',
    'import { here } from "./here"',
    'const late = () => import("lucide-react")',
  ].join('\n')
  assert.deepEqual(bareImports(source), ['react', '@tanstack/charts/scales/linear', 'lucide-react'])
})

// A package the stories reach but the server does not bundle ahead is found mid-request in dev, and React is loaded twice.
test('the server bundles ahead what the stories and components import', () => {
  const deps = serverDependencies()
  for (const specifier of ['react', 'react-dom/server', '@tanstack/charts/scales/point', 'radix-ui', 'react-markdown'])
    assert.ok(deps.includes(specifier), specifier)
  for (const specifier of deps) assert.doesNotMatch(specifier, /^(node:|storybook|@storybook\/|@lmfaole\/)/u)
})
