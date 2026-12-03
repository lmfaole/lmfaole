/**
 * What the stories say that their modules cannot: the line above each story (its JSDoc) and the code of its `render`, read from the source
 * text. The documentation portal (apps/design) imports the story modules themselves for everything else (the prose in `docs.description`,
 * `args`, `decorators`), so this reads only what a compiled module no longer has. And the order the stories are read in, which is
 * Storybook's `storySort` in `.storybook/preview.tsx`, so the portal keeps the one order the system already has.
 *
 * Pure functions of a file's text; nothing here is written to a file in the repository.
 */

import ts from "typescript"

/** The text of a `/** … *\/` comment, its stars and its indentation gone. */
function commentText(raw) {
  return raw
    .replace(/^\/\*\*/, "")
    .replace(/\*\/$/, "")
    .split("\n")
    .map((line) => line.replace(/^\s*\* ?/, ""))
    .join(" ")
    .replaceAll(/\s+/g, " ")
    .trim()
}

/** The JSDoc written right above `node`, or none. */
function docOf(node, source) {
  const ranges = ts.getLeadingCommentRanges(source, node.pos) ?? []
  const last = ranges.filter((range) => source.startsWith("/**", range.pos)).at(-1)
  return last === undefined ? undefined : commentText(source.slice(last.pos, last.end))
}

/** Code as it is read on its own: the indentation its lines share taken off, the first line's place in the file not counted. */
export function dedent(text) {
  const lines = text.split("\n")
  const indents = lines
    .slice(1)
    .filter((line) => line.trim() !== "")
    .map((line) => /^ */.exec(line)?.[0].length ?? 0)
  const shared = indents.length === 0 ? 0 : Math.min(...indents)
  return [lines[0], ...lines.slice(1).map((line) => line.slice(shared))].join("\n").trim()
}

/** The value under an `as` or a `satisfies`, so `{ … } satisfies Meta` is the object. */
function unwrap(node) {
  let at = node
  while (at !== undefined && (ts.isSatisfiesExpression(at) || ts.isAsExpression(at) || ts.isParenthesizedExpression(at))) at = at.expression
  return at
}

/** The property `name` of an object literal, or none. */
function property(object, name) {
  return object.properties.find((one) => ts.isPropertyAssignment(one) && one.name.getText() === name)?.initializer
}

/** The code of a `render`: the JSX it returns where it returns one at once, otherwise the body of the function. */
function renderOf(node, file) {
  const fn = unwrap(node)
  if (fn === undefined) return
  if (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) {
    const args = fn.parameters[0]?.name.getText(file)
    // A body of statements is the text from its first to its last, so the lines between keep their layout.
    const first = ts.isBlock(fn.body) ? fn.body.statements[0] : unwrap(fn.body)
    const last = ts.isBlock(fn.body) ? fn.body.statements.at(-1) : first
    if (first === undefined || last === undefined) return
    const start = first.getStart(file)
    const code = dedent(" ".repeat(file.getLineAndCharacterOfPosition(start).character) + file.text.slice(start, last.getEnd()))
    return { code, ...(args === undefined ? {} : { args }) }
  }
  // `render: page` or `render: Default.render`: another's, named.
  return { from: fn.getText(file) }
}

/**
 * A story file as its source writes it: the `title` and `component` of its meta (the object the file exports as default), and each story
 * it exports, in the order written, with its JSDoc (`description`) and its render. A render is `{ code, args? }` where it is written in
 * the story (`args` the name of its parameter, which the code reads), `{ from }` where it is another's (`Default.render`, a helper), and
 * none where the story has only `args`. A story spread from another (`{ ...Game, decorators }`) has that story's render. The meta's own
 * `render`, which every story without one uses, is the file's `render`.
 */
export function storyFile(source, fileName = "story.tsx") {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const constants = new Map()
  let meta
  const stories = []
  for (const statement of file.statements) {
    if (ts.isVariableStatement(statement)) stories.push(...storiesOf(statement, { file, source, constants }))
    if (ts.isExportAssignment(statement)) meta = metaOf(statement, constants)
  }
  return { ...metaFields(meta, file), stories: withSpreadRenders(stories) }
}

/** The stories a `const` statement exports (an object literal each); every value it names is kept in `constants`, for the meta. */
function storiesOf(statement, { file, source, constants }) {
  const exported = statement.modifiers?.some((one) => one.kind === ts.SyntaxKind.ExportKeyword) ?? false
  const found = []
  for (const declaration of statement.declarationList.declarations) {
    const value = unwrap(declaration.initializer)
    if (!ts.isIdentifier(declaration.name) || value === undefined) continue
    constants.set(declaration.name.text, value)
    if (exported && ts.isObjectLiteralExpression(value))
      found.push(storyOf({ name: declaration.name.text, value, description: docOf(statement, source) }, file))
  }
  return found
}

/** One story: its name, its JSDoc, its render, or the story it is spread from where it has no render of its own. */
function storyOf({ name, value, description }, file) {
  const render = property(value, "render")
  const spread = value.properties.find((one) => ts.isSpreadAssignment(one) && ts.isIdentifier(one.expression))
  return {
    name,
    ...(description === undefined ? {} : { description }),
    ...(render === undefined ? {} : { render: renderOf(render, file) }),
    ...(render === undefined && spread !== undefined ? { spread: spread.expression.getText(file) } : {}),
  }
}

/** The object `export default` names: the value itself, or the constant it names. */
function metaOf(statement, constants) {
  const value = unwrap(statement.expression)
  return value !== undefined && ts.isIdentifier(value) ? constants.get(value.text) : value
}

/** The meta's `title`, `component` and `render`, those it has. */
function metaFields(meta, file) {
  if (meta === undefined || !ts.isObjectLiteralExpression(meta)) return {}
  const title = property(meta, "title")
  const component = property(meta, "component")
  const render = property(meta, "render")
  return {
    ...(title !== undefined && ts.isStringLiteralLike(title) ? { title: title.text } : {}),
    ...(component !== undefined && ts.isIdentifier(component) ? { component: component.text } : {}),
    ...(render === undefined ? {} : { render: renderOf(render, file) }),
  }
}

/** Each story with the render of the story it is spread from (through a chain of spreads, each story once), and no `spread`. */
function withSpreadRenders(stories) {
  const byName = new Map(stories.map((story) => [story.name, story]))
  return stories.map(({ spread, ...story }) => {
    let from = spread === undefined ? undefined : byName.get(spread)
    const seen = new Set([story.name])
    while (from !== undefined && from.render === undefined && from.spread !== undefined && !seen.has(from.name)) {
      seen.add(from.name)
      from = byName.get(from.spread)
    }
    return from?.render === undefined ? story : { ...story, render: from.render }
  })
}

/** An array literal of strings and arrays as the value it is, the rest left out. */
function orderOf(node) {
  return node.elements.flatMap((element) => orderItem(element))
}

/** One element of an `order`: a name, a level's own order, or nothing. */
function orderItem(element) {
  if (ts.isStringLiteralLike(element)) return [element.text]
  if (ts.isArrayLiteralExpression(element)) return [orderOf(element)]
  return []
}

/**
 * The `order` of `storySort` in a Storybook preview: each level's names in the order they are read, a level's own order in the array right
 * after its name (`["Components", ["Layout", ["PageLayout", …], …]]`). An empty array where the preview has none.
 */
export function storySortOf(source) {
  const file = ts.createSourceFile("preview.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let found = []
  const visit = (node) => {
    if (ts.isPropertyAssignment(node) && node.name.getText(file) === "storySort" && ts.isObjectLiteralExpression(node.initializer)) {
      const order = property(node.initializer, "order")
      if (order !== undefined && ts.isArrayLiteralExpression(order)) found = orderOf(order)
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

/**
 * The titles (`Components/Layout/PageLayout`) in the order of `order`, as Storybook sorts them: at each level the names `order` gives come
 * first, in its order, and the rest after them, in the alphabet.
 */
export function sortedByOrder(titles, order) {
  const rank = (parts, level) => {
    const keys = []
    let at = level
    for (const part of parts) {
      const names = at.filter((one) => typeof one === "string")
      const index = names.indexOf(part)
      keys.push([index === -1 ? names.length : index, part])
      const next = index === -1 ? undefined : at[at.indexOf(part) + 1]
      at = Array.isArray(next) ? next : []
    }
    return keys
  }
  const compare = (a, b) => {
    const left = rank(a.split("/"), order)
    const right = rank(b.split("/"), order)
    for (let i = 0; i < Math.min(left.length, right.length); i++) {
      const [li, ln] = left[i]
      const [ri, rn] = right[i]
      if (li !== ri) return li - ri
      if (ln !== rn) return ln.localeCompare(rn)
    }
    return left.length - right.length
  }
  return titles.toSorted(compare)
}
