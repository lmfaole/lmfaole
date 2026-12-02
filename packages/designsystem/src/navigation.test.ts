/**
 * The rules for pages and navigation (README, «Pages and navigation»): a link out is always marked, the way between pages
 * says where you are, and a section that shows only the first of a list can link to all of it. These pin the parts that can
 * be pinned, so a later change cannot quietly bring back an unmarked external link or a tab that does not say it is current.
 */

import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { componentNames, componentSources } from "./testing.ts"

const read = (path: string): string => readFileSync(join(import.meta.dirname, path), "utf8")

test("a link out to another site is marked with the external symbol and read as external, wherever it is", () => {
  for (const file of ["components/internal/external-mark.tsx", "components/internal/action.tsx"]) {
    const source = read(file)
    assert.match(source, /name="external"/u, `${file}: marks the link with the external symbol`)
    assert.match(source, /sr-only/u, `${file}: tells a screen reader that it leaves`)
    assert.match(source, /noopener noreferrer/u, `${file}: opens without handing the new page window.opener`)
  }
})

test("the navigation says which place you are in, and is a bar at the foot on a phone and a rail at the left from tablet width, not tabs", () => {
  const nav = read("components/nav-bar/nav-bar.tsx")
  assert.match(nav, /"aria-current": "page"/u)
  assert.match(nav, /fixed inset-x-0 bottom-0/u, "a bar at the foot of the screen on a phone")
  assert.match(nav, /md:inset-y-0 md:left-0/u, "a rail down the left side from tablet width")
  assert.doesNotMatch(nav, /role="tab(?:list)?"/u, "navigation goes to other pages; tabs switch views of one page")
  assert.match(read("components/page-layout/page-layout.tsx"), /nav\?: ReactNode/u, "PageLayout leaves room for it")
})

test("an app with more pages than places has its menu as a tree: a labelled nav, the current page marked, a column from 64rem and a sheet behind «Meny» narrower", () => {
  const tree = read("components/side-nav/side-nav.tsx")
  assert.match(tree, /<nav aria-label=\{label\} data-side-nav="">/u)
  assert.match(tree, /"aria-current": "page"/u)
  assert.match(tree, /fixed inset-y-0 left-0[^"]*hidden[^"]*lg:block/u, "a column at the left from 64rem")
  assert.match(tree, /lg:hidden/u, "the bar with «Meny» below it")
  assert.match(tree, /<CommandButton command="show-modal"[^>]*label="Meny"/u, "opened by the browser's invoker commands")
  assert.match(tree, /<Overlay id=\{sheet\} variant="sheet"/u)
  assert.doesNotMatch(tree, /useState|aria-expanded|<details/u, "no state to keep, and nothing folds: every group is open")
  assert.match(read("components/page-layout/page-layout.tsx"), /:root:has\(\[data-side-nav\]\)/u, "PageLayout leaves room for its column")
})

test("the contents of a page link only to its own headings, and the way to the next page names it", () => {
  const contents = read("components/page-contents/page-contents.tsx")
  assert.match(contents, /href=\{`#\$\{item\.id\}`\}/u)
  assert.match(contents, /items\.length < 3\) return main/u, "a short page needs no contents")
  assert.match(contents, /@4xl:sticky/u)
  const pager = read("components/pager/pager.tsx")
  assert.match(pager, /<nav aria-label="Forrige og neste side"/u)
  assert.match(pager, /"Neste" : "Forrige"/u, "the direction is said in words")
  assert.match(pager, /\{to\.label\}/u, "and the page it goes to is named")
})

test("there is no tabs component: tabs switch views of the same content, and the design system does not hide content in tabs", () => {
  assert.equal(
    componentSources().some((file) => /tabs/u.test(file)),
    false,
  )
})

test("a section can link to the page with all of it", () => {
  const section = read("components/page-section/page-section.tsx")
  assert.match(section, /export type More\b/u)
  const start = section.indexOf("export function PageSection")
  assert.match(section.slice(start, section.indexOf(")) {", start)), /\bmore\?: More\b/u, "PageSection takes `more`")
})

test("the breadcrumbs, the list of subpages and the counts are links, not buttons: they go somewhere", () => {
  for (const file of ["components/breadcrumbs/breadcrumbs.tsx", "components/sub-pages/sub-pages.tsx", "components/summary-bar/summary-bar.tsx"])
    assert.match(read(file), /<a\s+href=/u, file)
  assert.doesNotMatch(read("components/summary-bar/summary-bar.tsx"), /onClick|<button/u)
})

test("the breadcrumbs are a labelled nav with an ordered list, the current page marked and not a link, and only the parent on a phone", () => {
  const crumbs = read("components/breadcrumbs/breadcrumbs.tsx")
  assert.match(crumbs, /<nav aria-label="Brødsmuler"/u)
  assert.match(crumbs, /<ol\b/u)
  assert.match(crumbs, /aria-current="page"/u)
  assert.match(crumbs, /md:hidden/u, "the parent alone, as a way back, on a phone")
  assert.match(crumbs, /hidden[^"]*md:flex/u, "the whole trail from tablet width")
  assert.match(crumbs, /items\.length < 2\) return null/u, "a page with no parent has none")
})

test("subpages are a list in ONE column, never a grid of cards or buttons", () => {
  const list = read("components/sub-pages/sub-pages.tsx")
  assert.match(list, /<ul className="grid gap-1">/u)
  assert.doesNotMatch(list, /grid-cols-\[repeat|columns-\d|Card\b/u)
})

test("the components this replaced are gone: no BackLink (the breadcrumbs are the way back) and no NavCards (SubPages is the list of pages)", () => {
  const files = componentNames()
  assert.equal(files.includes("back-link"), false)
  assert.equal(files.includes("nav-cards"), false)
})
