#!/usr/bin/env node
/**
 * The catalogue of the design system as data: every component an app may import, with its description and its props, read from the source
 * itself with react-docgen rather than written down anywhere. The documentation portal (apps/design) builds its component pages from this,
 * and `npm run manifest` prints it for a look.
 *
 * It deliberately does not read the stories. The portal imports those modules itself, so a component's prose (the story's
 * `docs.description`) and its examples (the story's `args`) come from the one place they are written, and an example can never drift from
 * the story the visual test checks. Nothing here is written to a file in the repository: a stored catalogue is a copy of the source, and a
 * copy rots.
 *
 * What an app may import is the package's own `exports` map and nothing else, so `components/ui/*`, `components/internal/*`, `card` and
 * `separator` are left out here exactly as they are left out there: the catalogue cannot name something a page is not allowed to use.
 *
 * Imports are not followed (`ignoreImporter`): `lib/app-glyphs.json` is JSON, which react-docgen's parser reads as JavaScript and fails
 * on, and following them costs four components and 23 props rather than gaining any.
 *
 * Two kinds of component come out with no props, and that is the honest answer rather than a gap to fill: one whose props are a union of
 * shapes (`EmptyState`, one shape per `reason`), which react-docgen cannot flatten, and one that only passes another component's props on
 * (`Table`). Both are documented in their story's prose, which the portal shows above the props.
 */

import { readdirSync, readFileSync } from "node:fs"
import { join, posix } from "node:path"
import { fileURLToPath } from "node:url"

import { builtinImporters, builtinResolvers, parse } from "react-docgen"
import ts from "typescript"

// Every exported component of a module, not only the first: wordmark.tsx is `AppMark` and `Wordmark`, first-run.tsx `FirstRun` and `FirstRunFinish`.
const RESOLVER = new builtinResolvers.FindExportedDefinitionsResolver()

/** What `pattern` captures of `value` at its `*` (`""` where it has none and the two are equal), or null where it does not match. */
export function capture(pattern, value) {
  const star = pattern.indexOf("*")
  if (star < 0) return pattern === value ? "" : null
  const before = pattern.slice(0, star)
  const after = pattern.slice(star + 1)
  if (!value.startsWith(before) || !value.endsWith(after) || value.length < before.length + after.length) return null
  return value.slice(before.length, value.length - after.length)
}

/**
 * What `specifier` ("./components/list") resolves to in a package's `exports` map, or null where it is not exported: either the map says
 * `null` for it, or nothing matches. An exact key wins over a pattern, and among patterns the longest part before the `*` wins, as Node
 * resolves them - which is what makes `"./components/ui/*": null` keep `./components/ui/table` private while `"./components/*"` is public.
 */
export function resolveExport(exports, specifier) {
  if (Object.hasOwn(exports, specifier)) return exports[specifier]
  let best = null
  for (const [pattern, target] of Object.entries(exports)) {
    if (!pattern.includes("*")) continue
    const rest = capture(pattern, specifier)
    if (rest === null) continue
    const before = pattern.slice(0, pattern.indexOf("*"))
    if (best !== null && before.length <= best.before.length) continue
    best = { before, target, rest }
  }
  if (best === null || best.target === null) return null
  return best.target.replace("*", best.rest)
}

/**
 * The component modules an app may import, as `{ specifier, file }` sorted by specifier: every entry of `exports` under `./components/`
 * whose target is one of `files`, and which still resolves to that file (so a more specific `null` pattern keeps its own out). `files` are
 * package-relative with the `./` the map writes, as `./src/components/list.tsx`.
 */
export function publicComponents(exports, files) {
  const found = []
  for (const [key, target] of Object.entries(exports)) {
    if (!key.startsWith("./components/") || typeof target !== "string") continue
    for (const file of files) {
      const rest = capture(target, file)
      if (rest === null) continue
      const specifier = key.includes("*") ? key.replace("*", rest) : key
      if (resolveExport(exports, specifier) === file) found.push({ specifier, file })
    }
  }
  return found.toSorted((a, b) => a.specifier.localeCompare(b.specifier))
}

/** A prop's type as it is written in the source (`"button" | "submit"`, `() => void`), on one line. */
export function typeOf(prop) {
  const type = prop.tsType ?? prop.type
  if (type === undefined || type === null) return "unknown"
  return String(type.raw ?? type.name ?? "unknown")
    .replaceAll(/\s+/g, " ")
    .trim()
}

/**
 * The type of every prop a file writes down, by name. react-docgen reads the shapes it knows and reports `unknown` for the rest - a
 * `readonly Crumb[]`, a type of the system's own - which was one prop in seven when this was written, and the annotation in the source
 * says each of them exactly. Only the written text is read, never resolved, so a page shows the type the author wrote rather than an
 * expansion of it. A name two components of one file annotate differently is left out: there is no telling which is meant, and a wrong
 * type is worse than none.
 */
export function writtenTypes(source, file) {
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX)
  const written = new Map()
  const walk = (node) => {
    if (ts.isPropertySignature(node) && node.type !== undefined && ts.isIdentifier(node.name)) {
      const name = node.name.text
      const type = node.type.getText(parsed).replaceAll(/\s+/g, " ").trim()
      written.set(name, written.has(name) && written.get(name) !== type ? null : type)
    }
    ts.forEachChild(node, walk)
  }
  walk(parsed)
  return written
}

/** A component's props, required first and then by name: a reader needs what must be passed before what may be. */
export function propsOf(doc, written = new Map()) {
  const props = Object.entries(doc.props ?? {}).map(([name, prop]) => ({
    name,
    required: prop.required === true,
    type: typeOf(prop) === "unknown" ? (written.get(name) ?? "unknown") : typeOf(prop),
    ...(prop.defaultValue?.value === undefined ? {} : { default: String(prop.defaultValue.value).replaceAll(/\s+/g, " ").trim() }),
    ...(prop.description === undefined || prop.description === "" ? {} : { description: prop.description }),
  }))
  return props.toSorted((a, b) => Number(b.required) - Number(a.required) || a.name.localeCompare(b.name))
}

/** No component in a module is not a failure: a module may export helpers only (`game-facts`, `haptics`, `pending-forms`). */
const NO_COMPONENT = /No suitable component definition found/

/** Every component react-docgen finds in `source`, with its description and props; none, where the module has no component. */
export function componentsOf(source, file) {
  let docs
  try {
    docs = parse(source, { filename: file, resolver: RESOLVER, importer: builtinImporters.ignoreImporter })
  } catch (error) {
    if (NO_COMPONENT.test(String(error))) return []
    throw error
  }
  const written = writtenTypes(source, file)
  return docs.map((doc) => ({
    name: doc.displayName ?? "",
    ...(doc.description === undefined || doc.description === "" ? {} : { description: doc.description }),
    props: propsOf(doc, written),
  }))
}

/** Every `.tsx` under `directory`, deepest last, as paths relative to it with `/` on every platform. */
function sources(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? sources(join(directory, entry.name), posix.join(prefix, entry.name))
      : entry.name.endsWith(".tsx")
        ? [posix.join(prefix, entry.name)]
        : [],
  )
}

/**
 * The whole catalogue: the package's version, and every component an app may import with the specifier it is imported by. Reads the
 * filesystem; the parts above it are pure and are what the test covers.
 */
export function manifest(root = join(import.meta.dirname, "..")) {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
  const files = sources(join(root, "src", "components")).map((file) => `./src/components/${file}`)
  const components = publicComponents(pkg.exports, files).flatMap(({ specifier, file }) =>
    componentsOf(readFileSync(join(root, file), "utf8"), file).map((component) => ({
      ...component,
      specifier: `${pkg.name}${specifier.slice(1)}`,
      file: file.slice(2),
    })),
  )
  return { version: pkg.version, components: components.toSorted((a, b) => a.name.localeCompare(b.name)) }
}

// Run, not imported: the test imports the pure parts above, so the reading and the printing wait for `npm run manifest`.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = manifest()
  const props = data.components.reduce((count, one) => count + one.props.length, 0)
  if (process.argv.includes("--count")) console.log(`${data.components.length} components, ${props} props, version ${data.version}`)
  else console.log(JSON.stringify(data, null, 2))
}
