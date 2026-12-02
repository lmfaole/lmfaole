/**
 * One reading direction: down (README, rule 7). What is read (titles, lists, sections, text) stands in ONE column, under each
 * other, in the order it matters, at a width the eye can follow. A row of columns makes the reader read across and then down, so the
 * order is in doubt, what comes first is hidden and the eye has more to do. Columns are for what is LOOKED AT: pictures, charts,
 * cards of equal weight, a few figures. On a wide screen the rest of the width is margin.
 *
 * These tests pin the choices that make that so, so a later change cannot quietly bring back a list in columns or a row of sections.
 * `VISUAL` may only shrink: each entry is a component whose columns hold things that are looked at.
 */

import { strict as assert } from "node:assert"
import { readFileSync, readdirSync } from "node:fs"
import { join, relative } from "node:path"
import { test } from "node:test"

import { componentFile } from "./testing.ts"

const src = import.meta.dirname

const files = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    // A story stands beside its component now; it is an example of the component, not a part of it.
    if (entry.isDirectory()) return entry.name === "ui" || entry.name === "__screenshots__" ? [] : files(path)
    return entry.name.endsWith(".tsx") && !entry.name.endsWith(".stories.tsx") ? [path] : []
  })

const read = (path: string): string => readFileSync(join(src, path), "utf8")

/** The `max-w-*` classes that are left in the components, per file: a measure for text, the size of a mark. (The reading column's is in `lib/page-width.ts` and is pinned above.) */
const ALLOWED_MAX_W: Readonly<Record<string, readonly string[]>> = {
  // A crumb on the way is cut at 16 characters, the way back at the width of the trail (long titles).
  "components/breadcrumbs/breadcrumbs.tsx": ["max-w-[16ch]", "max-w-full"],
  "components/error-page/error-page.tsx": ["max-w-prose"],
  "components/internal/empty-frame.tsx": ["max-w-[30ch]", "max-w-[42ch]"],
  "components/logos/logos.tsx": ["max-w-44"],
  "components/markdown/markdown.tsx": ["max-w-full"],
  "components/prose/prose.tsx": ["max-w-full"],
  // A place's name is cut at the width of its place in the bar (long titles).
  "components/nav-bar/nav-bar.tsx": ["max-w-full"],
  "components/page-header/page-header.tsx": ["max-w-prose"],
  "components/now-playing/now-playing.tsx": ["max-w-[min(22rem,38dvh)]", "max-w-md"],
  // A transcript without times is read as paragraphs, at the measure of text.
  "components/transcript/transcript.tsx": ["max-w-prose"],
}

/** The components whose columns hold things that are looked at (pictures, charts, small cards, figures), not read. */
const VISUAL: readonly string[] = ["components/layout/layout.tsx", "components/tiles/tiles.tsx"]

test("the page frame has no maximum width, and what is read stands in a reading column of 48rem, centred", () => {
  const widths = read("lib/page-width.ts")
  const frame = widths.match(/PAGE_COLUMN\s*=\s*"([^"]*)"/u)?.[1]
  assert.ok(frame !== undefined, "PAGE_COLUMN is a string")
  assert.doesNotMatch(frame, /max-w|max-inline|container\b|\bmx-auto\b/u, "the frame fills the page area; the measure is the reading column's")
  assert.match(frame, /\bw-full\b/u)
  assert.match(
    widths,
    /READING_COLUMN\s*=\s*"[^"]*\bmax-w-3xl\b[^"]*\bmx-auto\b|READING_COLUMN\s*=\s*"[^"]*\bmx-auto\b[^"]*\bmax-w-3xl\b/u,
    "READING_COLUMN is 48rem and centred",
  )
  assert.match(read("components/page-layout/page-layout.tsx"), /width = "reading"/u, "a page is in the reading column unless it says it is wide")
  assert.match(read("components/layout/layout.tsx"), /export function PageColumn\b[\s\S]*?READING_COLUMN/u, "PageColumn is always in it")
})

test("a max-width in a component is only a measure for text or the size of a mark, and only where it is listed", () => {
  const found: Record<string, string[]> = {}
  for (const file of files(src)) {
    const classes = [...new Set(readFileSync(file, "utf8").match(/(?<![\w-])max-(?:w|inline)-[^\s"'`}]+/gu) ?? [])].toSorted()
    if (classes.length > 0) found[relative(src, file)] = classes
  }
  assert.deepEqual(
    found,
    ALLOWED_MAX_W,
    "a layout got a max-width (the reading column is the one measure for a layout), or ALLOWED_MAX_W lists more than is left (lower it)",
  )
})

test("every list of text is ONE column, under each other: no CSS columns, no grid of columns", () => {
  for (const file of ["list", "fact-list", "internal/source-list"]) {
    const source = readFileSync(componentFile(file), "utf8")
    assert.doesNotMatch(source, /(?<![\w-])(?:\w+:)?columns-\d/u, `${file}: a list in CSS columns is read down and then across`)
    assert.doesNotMatch(source, /(?<![\w-])(?:\w+:)?grid-cols-\[repeat\(auto-/u, `${file}: a list in a grid of columns is read across and then down`)
  }
  assert.doesNotMatch(read("lib/page-width.ts"), /LIST_COLUMNS/u, "there is no longer a list in columns to ask for")
})

test("the sections of a page stand under each other: no side-by-side grid of sections, no group that spreads its parts", () => {
  const layout = read("components/layout/layout.tsx")
  const columns = layout.match(/const COLUMNS = \{([\s\S]*?)\} as const/u)?.[1] ?? ""
  assert.doesNotMatch(columns, /\bsections:/u, "Grid has no `sections`: parts of a page are not placed side by side")
  const section = read("components/page-section/page-section.tsx")
  assert.doesNotMatch(section, /export function (SectionGroup|SubSection)\b/u, "no groups of sections: a part of a part is a page of its own")
  assert.doesNotMatch(section, /GROUP_WIDTHS|col-span-full|width\??:/u)
})

test("columns are only for what is looked at: pictures, charts, small cards, figures", () => {
  const found = files(src)
    .filter((file) => /(?<![\w-])(?:\w+:)?grid-cols-\[repeat\(auto-/u.test(readFileSync(file, "utf8")))
    .map((file) => relative(src, file))
    .toSorted()
  assert.deepEqual(
    found,
    [...VISUAL].toSorted(),
    "a component lays things out in columns: if they are read, stand them under each other; if they are looked at, list it in VISUAL",
  )
})

test("a Grid fits as many columns as there is room for, for what is looked at", () => {
  const layout = read("components/layout/layout.tsx")
  const columns = layout.match(/const COLUMNS = \{([\s\S]*?)\} as const/u)?.[1] ?? ""
  for (const name of ["tiles", "charts"])
    assert.match(columns, new RegExp(`\\b${name}: "[^"]*auto-(?:fill|fit)`), `Grid columns="${name}" fits as many as there is room for`)
  assert.match(
    read("components/detail-layout/detail-layout.tsx"),
    /export function DetailLayout\b/u,
    "DetailLayout: a rail of reference beside the content on a wide screen, for the detail page's layout",
  )
})

test("galleries fit by room, not by a fixed count", () => {
  assert.match(read("components/tiles/tiles.tsx"), /auto-fill/u)
  assert.doesNotMatch(read("components/tiles/tiles.tsx"), /2xl:grid-cols-\d/u, "a fixed count stops growing")
})
