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
