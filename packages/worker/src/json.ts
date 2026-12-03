/**
 * Reading what is `unknown` (a parsed file, an API's answer, a row's column) without asserting a type with `as`: each helper looks, and says what
 * the value is or that it is not. The narrowing a reader then needs is `typeof` on what these give. No dependency, safe in a Worker.
 */

/** A JSON object's fields, read-only; an array is not one. */
export type Fields = Readonly<Record<string, unknown>>

/** Whether `value` is an object with fields (not `null`, not an array). */
export function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** What is at `path` in `value`, walking objects by key and arrays by index, or `undefined` where the path does not go. */
export function at(value: unknown, ...path: readonly (string | number)[]): unknown {
  return path.reduce<unknown>((here, step) => (typeof step === "number" ? list(here)[step] : field(here, step)), value)
}

/** An object's own field: `constructor` or `toString` are no field of a parsed object, so a key from outside never reaches its prototype. */
export function field(value: unknown, key: string): unknown {
  return isFields(value) && Object.hasOwn(value, key) ? value[key] : undefined
}

/** `value` as a list, or no items where it is not one. */
export function list(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : []
}

/** `value` where it is a string, else `undefined`. */
export function text(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}

/** `value` where it is a finite number, else `undefined`. */
export function count(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

/** What a field of a `Shape` holds: a string, a finite number or a boolean, with `?` after it where the field may be left out or `null`. */
type Kind = "string" | "number" | "boolean"
export type Shape = Readonly<Record<string, Kind | `${Kind}?`>>
type Of<K> = K extends "string" | "string?" ? string : K extends "number" | "number?" ? number : boolean
type Present<S extends Shape> = { readonly [F in keyof S as S[F] extends `${string}?` ? never : F]: Of<S[F]> }
type Optional<S extends Shape> = { readonly [F in keyof S as S[F] extends `${string}?` ? F : never]?: Of<S[F]> | null }
/** The object a `Shape` describes: `{ id: "number", name: "string?" }` is `{ id: number; name?: string | null }`. */
export type Shaped<S extends Shape> = Present<S> & Optional<S>

function isKind(kind: string, value: unknown): boolean {
  if (kind.startsWith("string")) return typeof value === "string"
  if (kind.startsWith("number")) return count(value) !== undefined
  return typeof value === "boolean"
}

/**
 * Whether `value` is an object with the fields `shape` names, each of its kind (an optional one may also be left out or `null`, which an API
 * often sends for a field it has nothing in). An API's answer is narrowed with it instead of being asserted to an interface; other fields are
 * let be.
 */
export function hasShape<const S extends Shape>(value: unknown, shape: S): value is Shaped<S> & Fields {
  if (!isFields(value)) return false
  return Object.entries(shape).every(([name, kind]) => {
    const here = field(value, name)
    return (kind.endsWith("?") && (here === undefined || here === null)) || isKind(kind, here)
  })
}

/** The items of `value` that have `shape`; an answer that is no list has none. */
export function listOf<const S extends Shape>(value: unknown, shape: S): (Shaped<S> & Fields)[] {
  return list(value).filter((item) => hasShape(item, shape))
}
