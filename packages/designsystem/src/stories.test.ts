import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { test } from "node:test"

import { storyFiles } from "./testing.ts"

const pkg = join(import.meta.dirname, "..")
const root = join(pkg, "stories")
/** Every story and docs page (`stories/…` and `src/components/<name>/…`), absolute. */
const everything = storyFiles().filter((file) => /\.(?:stories\.tsx|mdx)$/u.test(file))
const SECTIONS = ["Use it when", "Do not use it when", "Accessibility", "Related"] as const

test("every component's docs page has the sections of the template, as headings (the table of contents and the manifest read them)", () => {
  const missing: string[] = []
  for (const file of everything.filter((path) => path.endsWith(".stories.tsx"))) {
    const text = readFileSync(file, "utf8")
    const path = relative(pkg, file)
    // The token pages and the icon catalogue show values, not a component.
    if (path.startsWith("stories/foundations/tokens/") || path === "stories/foundations/icons/catalogue.stories.tsx" || !/^\s+component: [A-Z]/mu.test(text))
      continue
    for (const section of SECTIONS) if (!text.includes(`### ${section}\n`)) missing.push(`${path}: ${section}`)
  }
  assert.deepEqual(missing, [], "write the section in the story's docs description (designsystem-components, «Add or change a component»)")
})

// Storybook's id of a title (`Components/Lists/Rows` → `components-lists-rows`), as in the address of its docs page.
const idOf = (title: string) =>
  title
    .toLowerCase()
    .replaceAll(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:",.<>{}[\]\\/]/gu, "-")
    .replaceAll(/-+/gu, "-")
    .replaceAll(/^-|-$/gu, "")

type Order = readonly (string | Order)[]
const placed = (order: Order, prefix = ""): string[] => {
  const out: string[] = []
  let last = ""
  for (const item of order) {
    if (typeof item === "string") out.push((last = prefix + item))
    else out.push(...placed(item, `${last}/`))
  }
  return out
}

const titles = everything.map((file) => {
  const match = /title: "([^"]+)"|<Meta title="([^"]+)"/u.exec(readFileSync(file, "utf8"))
  return { file: relative(pkg, file), title: match?.[1] ?? match?.[2] ?? "" }
})
const preview = readFileSync(join(root, "..", ".storybook", "preview.tsx"), "utf8")
const isOrder = (value: unknown): value is Order => Array.isArray(value) && value.every((item) => typeof item === "string" || isOrder(item))
// The array literal after `storySort: { order:`, to its matching bracket, so it may be formatted over many lines (and end its lines
// with a comma, which JSON does not allow).
const BRACKETS: ReadonlyMap<string, number> = new Map([
  ["[", 1],
  ["]", -1],
])

const orderLiteral = (source: string): string => {
  const start = source.indexOf("[", /storySort:\s*\{\s*order:/u.exec(source)?.index ?? source.length)
  let depth = 0
  for (let at = start; at !== -1 && at < source.length; at++) {
    depth += BRACKETS.get(source[at] ?? "") ?? 0
    if (depth === 0) return source.slice(start, at + 1).replaceAll(/,(\s*\])/gu, "$1")
  }
  return "[]"
}
const parsed: unknown = JSON.parse(orderLiteral(preview))
const order: Order = isOrder(parsed) ? parsed : []

test("every story and guide has a place in the sidebar's order, and its file stands in the folder of its title", () => {
  const places = new Set(placed(order))
  assert.deepEqual(
    titles.filter(({ title }) => !places.has(title)).map(({ title }) => title),
    [],
    "place the title in storySort in .storybook/preview.tsx",
  )
  // A component's story stands beside it and is one of the components; the rest stand in `stories/`, in the folder of their root.
  const folderOf = (file: string): string => (file.startsWith("src/components/") ? "components" : (file.split("/")[1] ?? ""))
  const astray = titles.filter(({ file, title }) => file.split("/").length > 2 && folderOf(file) !== idOf(title.split("/")[0] ?? "")).map(({ file }) => file)
  assert.deepEqual(astray, [], "a file goes in the folder of its root (stories/foundations/… for Foundations/…), a component's beside it")
})

test("the components overview links every component, and every link between docs pages reaches one", () => {
  const ids = new Set(titles.map(({ title }) => idOf(title)))
  const overview = readFileSync(join(root, "components", "overview.mdx"), "utf8")
  const components = titles.filter(({ title }) => title.startsWith("Components/") && title !== "Components/Overview")
  assert.deepEqual(
    components.filter(({ title }) => !overview.includes(`(?path=/docs/${idOf(title)}--docs)`)).map(({ title }) => title),
    [],
    "add it to stories/components/overview.mdx",
  )
  const broken = everything.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(/\(\?path=\/docs\/([a-z0-9-]+)--docs\)/gu)].map((m) => m[1] ?? "").filter((id) => !ids.has(id)),
  )
  assert.deepEqual(broken, [])
})
