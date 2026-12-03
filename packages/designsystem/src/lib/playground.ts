/**
 * What a `Playground` is made of, as pure functions: the controls a component's props give, and the JSX a set of values is written as.
 * The props come from the catalogue (`scripts/manifest.mjs`) exactly as it reads them from the source, so a control can never offer a
 * value the type does not allow, and the code under the example is what an app would write to draw what the reader sees.
 *
 * Only the simple props are controls: one that is on or off, one of a few words, a text or a number. A prop that takes data (`items`,
 * `episode`), a handler or an element keeps the value the example was given; a form of controls for a list of objects is a worse way to
 * read it than the story that shows it filled in.
 */

/** A prop as the catalogue gives it. */
export interface CataloguedProp {
  /** Its name, as it is passed. */
  name: string
  /** Whether a page must pass it. */
  required: boolean
  /** Its type, as the source writes it. */
  type: string
  /** What it is when it is not passed, as the source writes it. */
  default?: string
  /** What it is for. */
  description?: string
}

/** A named type as the catalogue opens it, of which only what it stands for is read here (`Tone` → `"default" | "muted"`). */
export interface CataloguedType {
  /** Its name. */
  name: string
  /** What it stands for, where it is neither an object nor a long vocabulary. */
  type?: string
}

/** One control: what kind it is, the prop it sets, and for a choice the values it offers. */
export type Control =
  | {
      /** A checkbox: the prop is on or off. */
      kind: "boolean"
      /** The prop it sets, which is also its label. */
      prop: string
      /** What the prop is for, from the catalogue. */
      description?: string
    }
  | {
      /** A list to pick from: the prop is one of a few words. */
      kind: "choice"
      /** The prop it sets, which is also its label. */
      prop: string
      /** What the prop is for, from the catalogue. */
      description?: string
      /** The words the type allows, in the order it writes them. */
      options: readonly string[]
      /** Whether it may be left empty, so the prop is not passed. */
      optional: boolean
    }
  | {
      /** A text field: the prop is any text. */
      kind: "text"
      /** The prop it sets, which is also its label. */
      prop: string
      /** What the prop is for, from the catalogue. */
      description?: string
    }
  | {
      /** A field for a number. */
      kind: "number"
      /** The prop it sets, which is also its label. */
      prop: string
      /** What the prop is for, from the catalogue. */
      description?: string
    }

/** How a bracket changes how deep in a type a character is. */
const DEPTH: ReadonlyMap<string, number> = new Map([
  ["(", 1],
  ["{", 1],
  ["[", 1],
  ["<", 1],
  [")", -1],
  ["}", -1],
  ["]", -1],
  [">", -1],
])

/** The parts of a union at its top level, so `() => "a" | "b"` stays one part. */
function parts(type: string): string[] {
  const found: string[] = []
  let depth = 0
  let quoted = false
  let start = 0
  for (const [at, char] of type.split("").entries()) {
    if (char === '"') quoted = !quoted
    if (quoted) continue
    depth += DEPTH.get(char) ?? 0
    if (char === "|" && depth === 0) {
      found.push(type.slice(start, at).trim())
      start = at + 1
    }
  }
  found.push(type.slice(start).trim())
  return found.filter((part) => part !== "")
}

const LITERAL = /^"([^"]*)"$/u

/**
 * The controls for a component's props, in the catalogue's order (required first): `boolean` a checkbox, a union of words a choice, `string`
 * a text and `number` a number. A named type is looked up in `types`, so `tone?: Tone` is a choice of `Tone`'s words. `undefined` and `null`
 * in a union are left out of what is offered, and make a choice one that may be left empty.
 */
export function controlsOf(props: readonly CataloguedProp[], types: readonly CataloguedType[] = []): Control[] {
  const named = new Map(types.flatMap((one) => (one.type === undefined ? [] : [[one.name, one.type] as const])))
  return props.flatMap((prop): Control[] => {
    const about = prop.description === undefined ? {} : { description: prop.description }
    const all = parts(prop.type).flatMap((part) => (named.has(part) ? parts(named.get(part) ?? "") : [part]))
    const empty = all.some((part) => part === "undefined" || part === "null")
    const kinds = all.filter((part) => part !== "undefined" && part !== "null")
    const scalar = scalarOf(kinds)
    if (scalar !== null) return [{ kind: scalar, prop: prop.name, ...about }]
    if (kinds.length > 0 && kinds.every((part) => LITERAL.test(part))) {
      const options = kinds.map((part) => LITERAL.exec(part)?.[1] ?? "")
      return [{ kind: "choice", prop: prop.name, ...about, options, optional: empty || !prop.required }]
    }
    return []
  })
}

/** The control of a type that is one word (`boolean`, `string`, `number`) or `true | false`; `null` for any other. */
const SCALARS: ReadonlyMap<string, "boolean" | "text" | "number"> = new Map([
  ["boolean", "boolean"],
  ["string", "text"],
  ["number", "number"],
])
function scalarOf(kinds: readonly string[]): "boolean" | "text" | "number" | null {
  if (kinds.length === 1) return SCALARS.get(kinds[0] ?? "") ?? null
  if (kinds.length > 1 && kinds.every((part) => part === "true" || part === "false")) return "boolean"
  return null
}

/** The values a form of controls holds, as props: a checkbox on is `true`, off is `false`; an empty field is a prop not passed. */
export function valuesOf(controls: readonly Control[], read: (prop: string) => string | null): Record<string, unknown> {
  const values: Record<string, unknown> = {}
  for (const control of controls) {
    const raw = read(control.prop)
    if (control.kind === "boolean") values[control.prop] = raw !== null
    else if (raw === null || raw === "") continue
    else if (control.kind === "number") {
      const number = Number(raw)
      if (Number.isFinite(number)) values[control.prop] = number
    } else values[control.prop] = raw
  }
  return values
}

/** Is `value` a React element: what a story passes as `children` or an icon, which code can only name, not write out. */
function isElement(value: unknown): boolean {
  return typeof value === "object" && value !== null && "$$typeof" in value
}

/** The longest a value is written out in full; past it a list is its first item and how many more. */
const LONGEST = 72

/** A value as it is written in JSX, between `{` and `}`: `null`, `undefined`, a number or a boolean as it prints. */
function literal(value: unknown, room = LONGEST): string {
  if (typeof value === "string") return JSON.stringify(value)
  if (typeof value === "function") return "() => {}"
  if (isElement(value)) return "<…>"
  if (Array.isArray(value)) return arrayLiteral(value, room)
  if (typeof value === "object" && value !== null) return objectLiteral(value, room)
  return String(value)
}

/** A list as it is written: whole where it fits in `room`, else its first item and how many more. */
function arrayLiteral(value: readonly unknown[], room: number): string {
  const whole = `[${value.map((item) => literal(item, room)).join(", ")}]`
  if (whole.length <= room || value.length < 2) return whole
  return `[${literal(value[0], room)}, /* … ${value.length - 1} more */]`
}

/** An object as it is written, its fields that are not `undefined`, a key that is no name quoted. */
function objectLiteral(value: object, room: number): string {
  const fields = Object.entries(value).filter(([, field]) => field !== undefined)
  if (fields.length === 0) return "{}"
  return `{ ${fields.map(([key, field]) => `${/^[A-Za-z_$][\w$]*$/u.test(key) ? key : JSON.stringify(key)}: ${literal(field, room)}`).join(", ")} }`
}

/** One prop as an attribute: `look="quiet"`, `disabled`, `count={3}`. A string with a quote or a line break goes between braces. */
function attribute(name: string, value: unknown): string {
  if (value === true) return name
  if (typeof value === "string" && !/["\n{}]/u.test(value)) return `${name}="${value}"`
  return `${name}={${literal(value)}}`
}

/** `children` as it is written between the tags: words as they are, an element or a list as «…», anything else between braces. */
function childrenCode(children: unknown): string {
  if (children === undefined || children === null || children === false) return ""
  if (typeof children === "string" && !/[<>{}]/u.test(children)) return children
  if (isElement(children) || Array.isArray(children)) return "…"
  return `{${literal(children)}}`
}

/**
 * The JSX of `name` with `args`, as an app writes it: the props in the order given, a prop left `undefined` left out, and `children` between
 * the tags. On one line where it fits, otherwise a prop on each line.
 */
export function jsxOf(name: string, args: Readonly<Record<string, unknown>>): string {
  const { children, ...rest } = args
  const attributes = Object.entries(rest)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => attribute(key, value))
  const inside = childrenCode(children)
  const open = attributes.length === 0 ? `<${name}` : `<${name} ${attributes.join(" ")}`
  if (open.length + inside.length <= LONGEST + 8) return inside === "" ? `${open} />` : `${open}>${inside}</${name}>`
  const lines = [`<${name}`, ...attributes.map((one) => `  ${one}`)]
  return inside === "" ? `${lines.join("\n")}\n/>` : `${lines.join("\n")}\n>\n  ${inside}\n</${name}>`
}

/**
 * The code of a story's `render` with its `args` written in, so it reads as an app writes it: `<Button {...args} />` becomes the JSX of
 * those args, a `{...args}` beside other props becomes their attributes, and `justify={args.justify ?? "start"}` the value it has (or its
 * fallback). `param` is the name the render gives its args.
 */
export function withArgs(code: string, param: string, args: Readonly<Record<string, unknown>>): string {
  if (!/^[A-Za-z_$][\w$]*$/u.test(param)) return code
  const given = Object.entries(args).filter(([key, value]) => key !== "children" && value !== undefined)
  return (
    code
      // The element is nothing but the args: the whole element, children between its tags.
      .replaceAll(
        new RegExp(`^([ \\t]*)(.*?)<([A-Z][\\w.]*) \\{\\.\\.\\.${param}\\} />`, "gm"),
        (...[, indent = "", before = "", tag = ""]: string[]) => `${indent}${before}${jsxOf(tag, args).replaceAll("\n", `\n${indent}`)}`,
      )
      .replaceAll(new RegExp(` ?\\{\\.\\.\\.${param}\\}`, "g"), () =>
        given.length === 0 ? "" : ` ${given.map(([key, value]) => attribute(key, value)).join(" ")}`,
      )
      .replaceAll(
        new RegExp(` ([\\w-]+)=\\{${param}\\.(\\w+)(?: \\?\\? ([^{}]+?))?\\}`, "g"),
        (...[, name = "", key = "", fallback]: (string | undefined)[]) => {
          if (args[key] !== undefined) return ` ${attribute(name, args[key])}`
          if (fallback === undefined) return ""
          return /^"[^"\n{}]*"$/u.test(fallback) ? ` ${name}=${fallback}` : ` ${name}={${fallback}}`
        },
      )
  )
}
