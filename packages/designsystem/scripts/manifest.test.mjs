import assert from "node:assert/strict"
import { test } from "node:test"

import { capture, componentsOf, manifest, propsOf, publicComponents, resolveExport, typeOf, writtenTypes } from "../scripts/manifest.mjs"

const EXPORTS = {
  "./theme.css": "./src/theme.css",
  "./components/table": "./src/components/ui/table.tsx",
  "./components/card": null,
  "./components/ui/*": null,
  "./components/internal/*": null,
  "./components/*": "./src/components/*.tsx",
}

test("an exports map resolves as Node resolves it: the exact key first, then the longest pattern, and null is private", () => {
  assert.equal(capture("./components/*", "./components/ui/table"), "ui/table")
  assert.equal(capture("./theme.css", "./theme.css"), "")
  assert.equal(capture("./theme.css", "./other.css"), null)

  assert.equal(resolveExport(EXPORTS, "./components/list"), "./src/components/list.tsx")
  assert.equal(resolveExport(EXPORTS, "./components/table"), "./src/components/ui/table.tsx")
  assert.equal(resolveExport(EXPORTS, "./components/card"), null)
  assert.equal(resolveExport(EXPORTS, "./components/ui/table"), null, "the longer pattern wins over ./components/*")
  assert.equal(resolveExport(EXPORTS, "./components/internal/action"), null)
  assert.equal(resolveExport(EXPORTS, "./lib/dates"), null, "nothing matches it")
})

test("the catalogue names a component once, by the specifier an app imports it with, and nothing the map keeps private", () => {
  const files = ["./src/components/list.tsx", "./src/components/card.tsx", "./src/components/ui/table.tsx", "./src/components/internal/action.tsx"]
  assert.deepEqual(publicComponents(EXPORTS, files), [
    { specifier: "./components/list", file: "./src/components/list.tsx" },
    { specifier: "./components/table", file: "./src/components/ui/table.tsx" },
  ])
})

test("a prop's type is as it is written, and the props a reader must pass come before the ones they may", () => {
  assert.equal(typeOf({ tsType: { name: "union", raw: '"button"\n  | "submit"' } }), '"button" | "submit"')
  assert.equal(typeOf({ tsType: { name: "string" } }), "string")
  assert.equal(typeOf({}), "unknown")

  const props = propsOf({
    props: {
      zoom: { required: false, tsType: { name: "number" }, defaultValue: { value: "1" }, description: "How close" },
      label: { required: true, tsType: { name: "string" } },
      action: { required: false, tsType: { name: "signature", raw: "() => void" } },
    },
  })
  assert.deepEqual(props, [
    { name: "label", required: true, type: "string" },
    { name: "action", required: false, type: "() => void" },
    { name: "zoom", required: false, type: "number", default: "1", description: "How close" },
  ])
})

test("a type react-docgen cannot read is taken from the source as it is written, unless the file writes that name two ways", () => {
  const written = writtenTypes(
    `
      type Crumb = { href: string; title: string }
      export function Breadcrumbs({ items }: { items: readonly Crumb[] }) { return null }
      function byHour(rows: readonly Crumb[]): { hour: string; items: Crumb[] }[] { return [] }
      export function Note({ text }: { text: string }) { return null }
    `,
    "breadcrumbs.tsx",
  )
  assert.equal(written.get("text"), "string")
  assert.equal(written.get("href"), "string")
  assert.equal(written.get("items"), null, "two annotations of one name is no answer at all")

  const props = propsOf({ props: { items: { required: true, tsType: { name: "unknown" } } } }, new Map([["items", "readonly Crumb[]"]]))
  assert.deepEqual(props, [{ name: "items", required: true, type: "readonly Crumb[]" }])
  assert.equal(propsOf({ props: { items: { required: true, tsType: { name: "unknown" } } } }, new Map([["items", null]]))[0]?.type, "unknown")
})

test("every exported component of a module is read, with its comment; a module of helpers alone has none", () => {
  const source = `
    /** What a reader is told when there is nothing yet. */
    export function Note({ text, tone = "quiet" }: { text: string; tone?: "quiet" | "loud" }) {
      return <p>{text}{tone}</p>
    }
    /** The line under it. */
    export function NoteFoot({ children }: { children: React.ReactNode }) {
      return <small>{children}</small>
    }
  `
  const found = componentsOf(source, "note.tsx")
  assert.deepEqual(found.map(({ name }) => name).toSorted(), ["Note", "NoteFoot"])
  assert.equal(found.find(({ name }) => name === "Note")?.description, "What a reader is told when there is nothing yet.")
  assert.deepEqual(
    found.find(({ name }) => name === "Note")?.props.map(({ name, required }) => `${name}${required ? "!" : ""}`),
    ["text!", "tone"],
  )

  assert.deepEqual(componentsOf("export const hasPlayed = (n: number) => n > 0", "game-facts.tsx"), [])
})

test("the real catalogue is the package's own exports map, read from the source", () => {
  const { version, components } = manifest()
  const names = new Set(components.map(({ name }) => name))
  assert.match(version, /^\d+\.\d+\.\d+$/)
  assert.ok(components.length > 100, `only ${components.length} components`)

  assert.ok(names.has("Button") && names.has("EmptyState") && names.has("Table"), "a component an app imports is in it")
  assert.ok(!names.has("Card") && !names.has("Separator"), "what the exports map keeps private is not in it")
  assert.equal(components.find(({ name }) => name === "Table")?.specifier, "@lmfaole/designsystem/components/table")

  const button = components.find(({ name }) => name === "Button")?.props ?? []
  assert.ok(
    button.some(({ name }) => name === "children"),
    "Button takes children",
  )
  const order = button.map(({ required }) => required)
  assert.deepEqual(
    order,
    order.toSorted((a, b) => Number(b) - Number(a)),
    "the required props come first",
  )

  assert.equal(components.find(({ name }) => name === "Breadcrumbs")?.props[0]?.type, "readonly Crumb[]", "a type of the system's own is written out")
  const typeless = components.flatMap(({ name, props }) => props.filter((prop) => prop.type === "unknown").map((prop) => `${name}.${prop.name}`))
  assert.ok(typeless.length < 10, `${typeless.length} props without a type: ${typeless.join(", ")}`)
})
