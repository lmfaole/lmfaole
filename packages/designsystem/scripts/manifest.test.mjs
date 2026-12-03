import assert from "node:assert/strict"
import { test } from "node:test"

import ts from "typescript"

import { capture, componentsOf, manifest, namedTypes, propsOf, publicComponents, resolveExport, typeNames, typeOf, writtenTypes } from "../scripts/manifest.mjs"

/** A program of the files given, in memory, so the checker resolves an import between them as it does in the package. */
function checked(files) {
  const host = ts.createCompilerHost({})
  const read = host.getSourceFile.bind(host)
  const parse = { languageVersion: ts.ScriptTarget.Latest, jsDocParsingMode: ts.JSDocParsingMode.ParseAll }
  host.getSourceFile = (name, version) => (name in files ? ts.createSourceFile(name, files[name], parse, true, ts.ScriptKind.TSX) : read(name, version))
  host.fileExists = (name) => name in files || ts.sys.fileExists(name)
  host.readFile = (name) => files[name] ?? ts.sys.readFile(name)
  host.directoryExists = (name) => name === "/src" || ts.sys.directoryExists(name)
  const options = { jsx: ts.JsxEmit.ReactJSX, strict: true, noEmit: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler }
  const program = ts.createProgram(Object.keys(files), options, host)
  return { checker: program.getTypeChecker(), at: (name) => program.getSourceFile(name) }
}

const EXPORTS = {
  "./theme.css": "./src/theme.css",
  "./components/table": "./src/components/ui/table.tsx",
  "./components/card": null,
  "./components/ui/*": null,
  "./components/internal/*": null,
  "./components/*": "./src/components/*/*.tsx",
}

test("an exports map resolves as Node resolves it: the exact key first, then the longest pattern, and null is private", () => {
  assert.equal(capture("./components/*", "./components/ui/table"), "ui/table")
  assert.equal(capture("./theme.css", "./theme.css"), "")
  assert.equal(capture("./theme.css", "./other.css"), null)
  assert.equal(capture("./src/components/*/*.tsx", "./src/components/list/list.tsx"), "list", "every * is the same text")
  assert.equal(capture("./src/components/*/*.tsx", "./src/components/list/badge.tsx"), null)
  assert.equal(capture("./src/components/*/*.tsx", "./src/components/layout/grid.stories.tsx"), null)

  assert.equal(resolveExport(EXPORTS, "./components/list"), "./src/components/list/list.tsx")
  assert.equal(resolveExport(EXPORTS, "./components/table"), "./src/components/ui/table.tsx")
  assert.equal(resolveExport(EXPORTS, "./components/card"), null)
  assert.equal(resolveExport(EXPORTS, "./components/ui/table"), null, "the longer pattern wins over ./components/*")
  assert.equal(resolveExport(EXPORTS, "./components/internal/action"), null)
  assert.equal(resolveExport(EXPORTS, "./lib/dates"), null, "nothing matches it")
})

test("the catalogue names a component once, by the specifier an app imports it with, and nothing the map keeps private", () => {
  const files = ["./src/components/list/list.tsx", "./src/components/card/card.tsx", "./src/components/ui/table.tsx", "./src/components/internal/action.tsx"]
  assert.deepEqual(publicComponents(EXPORTS, files), [
    { specifier: "./components/list", file: "./src/components/list/list.tsx" },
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

test("a named type of the system's own is opened where a component's file can see it: fields, shapes or what it stands for", () => {
  assert.deepEqual(typeNames('readonly NavItem[] | "Plain" | Record<string, Tone>'), ["NavItem", "Record", "Tone"])
  const { checker, at } = checked({
    "/src/words.ts": `
      /** The colour of meaning. */
      export type Tone = "default" | "muted"
      /** Where a link goes. */
      export interface LinkTo { href: string; /** What it says. */ label: string; tone?: Tone }
    `,
    "/src/crumbs.tsx": `
      import type { LinkTo } from "./words"
      export type Crumb = Omit<LinkTo, "tone">
      type Shape = { reason: "empty"; what: string } | { reason: "done"; query?: never }
      export function Crumbs({ items }: { items: readonly Crumb[] }) { return null }
    `,
  })
  const types = namedTypes({
    checker,
    sourceFile: at("/src/crumbs.tsx"),
    written: ["readonly Crumb[]", "Shape", "ReactNode"],
    inSource: (file) => file.startsWith("/src/"),
  })
  assert.deepEqual(
    types.map(({ name }) => name),
    ["Crumb", "Shape"],
    "what the platform declares is not opened",
  )
  assert.deepEqual(types[0]?.fields, [
    { name: "href", required: true, type: "string" },
    { name: "label", required: true, type: "string", description: "What it says." },
  ])
  assert.deepEqual(
    types[1]?.shapes?.map((shape) => shape.map(({ name }) => name)),
    [["reason", "what"], ["reason"]],
    "a field written `?: never` is not a field",
  )
  const deeper = namedTypes({ checker, sourceFile: at("/src/crumbs.tsx"), written: ["LinkTo"], inSource: (file) => file.startsWith("/src/") })
  assert.deepEqual(
    deeper.map(({ name }) => name),
    ["LinkTo", "Tone"],
    "a field's own named type is opened too",
  )
  assert.deepEqual(deeper[1], { name: "Tone", description: "The colour of meaning.", type: '"default" | "muted"' })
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
  assert.ok(components.length > 50, `only ${components.length} components`)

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

test("every prop of every component, and every field of a named type a prop takes, says what it is for", () => {
  const { components } = manifest()
  const bare = components.flatMap(({ name, props }) => props.filter((prop) => prop.description === undefined).map((prop) => `${name}.${prop.name}`))
  assert.deepEqual(bare, [], `${bare.length} props with no comment in the source: ${bare.join(", ")}`)
  const types = new Map(components.flatMap((component) => component.types.map((type) => [type.name, type])))
  const blank = [...types.values()].flatMap(({ name, fields = [], shapes = [] }) => [
    ...new Set([...fields, ...shapes.flat()].filter((field) => field.description === undefined).map((field) => `${name}.${field.name}`)),
  ])
  assert.deepEqual(blank, [], `${blank.length} fields with no comment in the source: ${blank.join(", ")}`)
  assert.ok(
    types.get("Crumb")?.fields?.some(({ name }) => name === "href"),
    "Crumb is opened",
  )
  assert.ok(
    components.find(({ name }) => name === "EmptyState")?.types.some(({ shapes }) => shapes !== undefined),
    "EmptyState's shapes are opened",
  )
})
