#!/usr/bin/env node
/**
 * The catalogue of the design system as data: every component an app may import, with its description and its props, read from the source
 * itself with react-docgen rather than written down anywhere. The documentation portal (apps/design) builds its component pages from this,
 * and `npm run manifest` prints it for a look.
 *
 * It deliberately does not read the stories. The portal imports those modules itself, so a component's prose (the story's
 * `docs.description`) and its examples (the story's `args`) come from the one place they are written, and an example can never drift from
 * the story the visual test checks. What a module no longer has (a story's JSDoc, the code of its `render`) is read from the stories' text
 * by `scripts/stories.mjs`. Nothing here is written to a file in the repository: a stored catalogue is a copy of the source, and a copy rots.
 *
 * What an app may import is the package's own `exports` map and nothing else, so `components/ui/*`, `components/internal/*`, `card` and
 * `separator` are left out here exactly as they are left out there: the catalogue cannot name something a page is not allowed to use.
 *
 * Imports are not followed (`ignoreImporter`): `lib/app-glyphs.json` is JSON, which react-docgen's parser reads as JavaScript and fails
 * on, and following them costs four components and 23 props rather than gaining any.
 *
 * A prop whose type is a name of the system's own (`readonly Crumb[]`, `Tone`) says little by its name, so the named types a component's
 * props mention are opened as well (`types`), with the TypeScript checker rather than react-docgen: a field reaches a reader through an
 * import, an `extends` or an `Omit`, and the checker follows those as the compiler does. A component whose props are a union of shapes
 * (`EmptyState`, one shape per `reason`) comes out of react-docgen with none, and is opened through the type of its one parameter. One
 * that only passes another component's props on (`Table`) has none to show, which is the honest answer; its story's prose says what it takes.
 *
 * Every prop and every field of an opened type says what it is for: the test fails on one that does not, which is what keeps a page from
 * showing an empty cell.
 */

import { readdirSync, readFileSync } from "node:fs"
import { join, posix } from "node:path"

import { builtinImporters, builtinResolvers, parse } from "react-docgen"
import ts from "typescript"

// Every exported component of a module, not only the first: wordmark.tsx is `AppMark` and `Wordmark`.
const RESOLVER = new builtinResolvers.FindExportedDefinitionsResolver()

/**
 * What `pattern` captures of `value` at its `*` (`""` where it has none and the two are equal), or null where it does not match. A target
 * may have more than one `*`, each standing for the same text, as Node fills them in (`./components/list` to `./src/components/list/list.tsx`).
 */
export function capture(pattern, value) {
  const parts = pattern.split("*")
  if (parts.length === 1) return pattern === value ? "" : null
  const fixed = parts.reduce((sum, part) => sum + part.length, 0)
  const length = (value.length - fixed) / (parts.length - 1)
  if (!Number.isInteger(length) || length < 0) return null
  const rest = value.slice(parts[0].length, parts[0].length + length)
  return parts.join(rest) === value ? rest : null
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
  return best.target.replaceAll("*", best.rest)
}

/**
 * The component modules an app may import, as `{ specifier, file }` sorted by specifier: every entry of `exports` under `./components/`
 * whose target is one of `files`, and which still resolves to that file (so a more specific `null` pattern keeps its own out). `files` are
 * package-relative with the `./` the map writes, as `./src/components/list/list.tsx`.
 */
export function publicComponents(exports, files) {
  const found = []
  for (const [key, target] of Object.entries(exports)) {
    if (!key.startsWith("./components/") || typeof target !== "string") continue
    for (const file of files) {
      const rest = capture(target, file)
      if (rest === null) continue
      const specifier = key.includes("*") ? key.replaceAll("*", rest) : key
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
const NO_COMPONENT = "No suitable component definition found"

/** Every component react-docgen finds in `source`, with its description and props; none, where the module has no component. */
export function componentsOf(source, file) {
  let docs
  try {
    docs = parse(source, { filename: file, resolver: RESOLVER, importer: builtinImporters.ignoreImporter })
  } catch (error) {
    if (String(error).includes(NO_COMPONENT)) return []
    throw error
  }
  const written = writtenTypes(source, file)
  return docs.map((doc) => ({
    name: doc.displayName ?? "",
    ...(doc.description === undefined || doc.description === "" ? {} : { description: doc.description }),
    props: propsOf(doc, written),
  }))
}

/** The capitalised names a written type mentions (`readonly NavItem[]` → `NavItem`); whether each is the system's own is the checker's to say. */
export function typeNames(written) {
  return [...new Set(written.replaceAll(/"[^"]*"/g, "").match(/\b[A-Z]\w*/g) ?? [])]
}

/**
 * The comment a field or a type is written with. The parser attaches a `/** … *\/` only where it starts a line, and this system writes most
 * props' comments inline (`what: string; /** … *\/ description: string`), so where the checker has none the comment before the declaration
 * is read from the text. A field of `Omit<LinkTo, "icon">` is a copy the checker makes, and its comment is on the field it was copied from.
 */
export function commentOf(checker, symbol) {
  const origin = symbol.links?.syntheticOrigin ?? symbol
  const documented = ts.displayPartsToString(origin.getDocumentationComment(checker)).trim()
  if (documented !== "") return documented
  const declaration = origin.declarations?.[0]
  if (declaration === undefined) return ""
  // The trivia before the declaration, not `getLeadingCommentRanges`: a comment on the line of the `;` before counts as that token's trailing one.
  const trivia = declaration.getSourceFile().text.slice(declaration.pos, declaration.getStart())
  const comment = [...trivia.matchAll(/\/\*\*([\s\S]*?)\*\//g)].at(-1)?.[1]
  if (comment === undefined) return ""
  return comment
    .split("\n")
    .map((line) => line.replace(/^\s*\* ?/, "").trim())
    .join(" ")
    .trim()
}

/** A field of a named type: its name, whether it must be given, its type as written where the source writes one, and its comment. */
function fieldOf(checker, symbol) {
  const declaration = symbol.declarations?.[0]
  const written = declaration !== undefined && "type" in declaration && declaration.type !== undefined ? declaration.type.getText() : undefined
  const type = written ?? checker.typeToString(checker.getTypeOfSymbol(symbol), undefined, ts.TypeFormatFlags.NoTruncation)
  const description = commentOf(checker, symbol)
  return {
    name: symbol.name,
    required: (symbol.flags & ts.SymbolFlags.Optional) === 0,
    type: type.replaceAll(/\s+/g, " ").trim(),
    ...(description === "" ? {} : { description }),
  }
}

/** The fields of an object type, required first and then by name, as the props are; the ones written `?: never` are a union's bookkeeping. */
function fieldsOf(checker, type) {
  return checker
    .getPropertiesOfType(type)
    .map((symbol) => fieldOf(checker, symbol))
    .filter((field) => field.type !== "never")
    .toSorted((a, b) => Number(b.required) - Number(a.required) || a.name.localeCompare(b.name))
}

/** The most values of a union that are written out; more is a vocabulary with its own guide. */
const LONGEST_UNION = 16

// A tuple and an array are objects to the checker, but a reader reads them as what they are written as (`readonly [string, FactValue]`).
const isObject = (type, checker) =>
  (type.flags & ts.TypeFlags.Object) !== 0 && type.getCallSignatures().length === 0 && !checker.isTupleType(type) && !checker.isArrayType(type)

/**
 * The named types of the system's own that a component's props mention, opened: an object type is its fields, a union of objects is its
 * shapes (one per `reason` of `EmptyState`), and anything else is what it stands for (`Tone` → `"default" | "muted" | "destructive"`). A name
 * is looked up where the component's file can see it, so an import, an alias and an `extends` resolve as the compiler resolves them; a name
 * declared outside `src` (`ReactNode`, `Omit`) is the platform's and is not opened. The fields' own named types are followed one level more,
 * which is as deep as any of them goes.
 */
export function namedTypes({ checker, sourceFile, written, inSource }) {
  const opened = new Map()
  const open = (names, at, depth) => {
    const scope = checker.getSymbolsInScope(at, ts.SymbolFlags.Type | ts.SymbolFlags.Alias)
    for (const name of names) {
      const symbol = opened.has(name) ? undefined : symbolNamed(checker, scope, name)
      const declaration = symbol?.declarations?.[0]
      if (declaration === undefined || !inSource(declaration.getSourceFile().fileName)) continue
      const { entry, fields } = openedType(checker, name, symbol)
      opened.set(name, entry)
      if (depth > 0 && fields !== null)
        open(
          fields.flatMap((field) => typeNames(field.type)),
          declaration.getSourceFile(),
          depth - 1,
        )
    }
  }
  open(written.flatMap(typeNames), sourceFile, 1)
  return [...opened.values()].toSorted((a, b) => a.name.localeCompare(b.name))
}

/** The type `name` stands for in `scope`, through its export and its alias, or none. */
function symbolNamed(checker, scope, name) {
  const local = scope.find((one) => one.name === name)
  if (local === undefined) return
  // An exported declaration is in the file's scope as its local stand-in, whose declared type is the error type: the export is the real one.
  const symbol = checker.getExportSymbolOfSymbol(local)
  return (symbol.flags & ts.SymbolFlags.Alias) === 0 ? symbol : checker.getAliasedSymbol(symbol)
}

/**
 * A named type opened (`entry`): its fields, its shapes, how many values it has, or what it stands for. `fields` is every field it has (of
 * every shape), whose own named types are followed, or null where it has none to follow.
 */
function openedType(checker, name, symbol) {
  const type = checker.getDeclaredTypeOfSymbol(symbol)
  const description = commentOf(checker, symbol)
  const about = description === "" ? {} : { description }
  if (isObject(type, checker) || (type.flags & ts.TypeFlags.Intersection) !== 0) {
    const fields = fieldsOf(checker, type)
    return { entry: { name, ...about, fields }, fields }
  }
  if (type.isUnion() && type.types.every((member) => isObject(member, checker))) {
    const shapes = type.types.map((member) => fieldsOf(checker, member))
    return { entry: { name, ...about, shapes }, fields: shapes.flat() }
  }
  // `IconName` is 180 names: a list that long is the guide's to show (Icons), and here only how many there are.
  if (type.isUnion() && type.types.length > LONGEST_UNION) return { entry: { name, ...about, values: type.types.length }, fields: null }
  return {
    entry: { name, ...about, type: checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.InTypeAlias) },
    fields: null,
  }
}

/**
 * The type of a component's one parameter, where react-docgen found no props: `EmptyState(props: EmptyStateProps)` is a union of shapes it
 * cannot flatten, and naming the type lets `namedTypes` open it. A pass-through (`React.ComponentProps<"table">`) is the platform's and stays
 * closed.
 */
function parameterType(sourceFile, name) {
  let found
  const walk = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) found = node.parameters[0]?.type?.getText(sourceFile)
    else ts.forEachChild(node, walk)
  }
  walk(sourceFile)
  return found
}

/** Every `.tsx` under `directory` but a story and its pictures, deepest last, as paths relative to it with `/` on every platform. */
function sources(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => sourcesAt(entry, { directory, prefix }))
}

/** The sources an entry of a directory is: the ones under a folder (not the stories' pictures), a component's file, or none. */
function sourcesAt(entry, { directory, prefix }) {
  if (entry.isDirectory()) return entry.name === "__screenshots__" ? [] : sources(join(directory, entry.name), posix.join(prefix, entry.name))
  return entry.name.endsWith(".tsx") && !entry.name.endsWith(".stories.tsx") ? [posix.join(prefix, entry.name)] : []
}

/**
 * The whole catalogue: the package's version, and every component an app may import with the specifier it is imported by. Reads the
 * filesystem; the parts above it are pure and are what the test covers.
 */
export function manifest(root = join(import.meta.dirname, "..")) {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
  const files = sources(join(root, "src", "components")).map((file) => `./src/components/${file}`)
  const exported = publicComponents(pkg.exports, files)
  // One program for the package, so a named type resolves through its imports as the compiler resolves it.
  const config = ts.getParsedCommandLineOfConfigFile(join(root, "tsconfig.json"), {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} })
  const program = ts.createProgram(
    exported.map(({ file }) => join(root, file)),
    config?.options ?? {},
  )
  const checker = program.getTypeChecker()
  const own = join(root, "src")
  const inSource = (fileName) => fileName.startsWith(own) && !fileName.includes("node_modules")
  const components = exported.flatMap(({ specifier, file }) => {
    const source = readFileSync(join(root, file), "utf8")
    const sourceFile = program.getSourceFile(join(root, file))
    return componentsOf(source, file).map((component) => {
      const written = component.props.map((prop) => prop.type)
      if (component.props.length === 0 && sourceFile !== undefined) written.push(parameterType(sourceFile, component.name) ?? "")
      const types = sourceFile === undefined ? [] : namedTypes({ checker, sourceFile, written, inSource })
      return { ...component, types, specifier: `${pkg.name}${specifier.slice(1)}`, file: file.slice(2) }
    })
  })
  return { version: pkg.version, components: components.toSorted((a, b) => a.name.localeCompare(b.name)) }
}

// Run, not imported: the test imports the pure parts above, so the reading and the printing wait for `npm run manifest`.
if (process.argv[1] === import.meta.filename) {
  const data = manifest()
  const props = data.components.reduce((count, one) => count + one.props.length, 0)
  if (process.argv.includes("--count")) console.info(`${data.components.length} components, ${props} props, version ${data.version}`)
  else console.info(JSON.stringify(data, null, 2))
}
