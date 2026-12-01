// Reading the unknown (json.ts): what each helper gives for what it is meant for, and for everything else.
import assert from "node:assert/strict"
import { test } from "node:test"

import { at, count, field, isFields, list, text } from "./json.ts"

test("an object with fields is one; null, an array and a primitive are not", () => {
  assert.equal(isFields({ a: 1 }), true)
  assert.equal(isFields({}), true)
  for (const value of [null, undefined, [], "a", 1]) assert.equal(isFields(value), false, String(value))
})

test("a path walks objects by key and arrays by index", () => {
  const value = { services: [{ binding: "ACTIVITY" }], triggers: { crons: ["*/15 * * * *"] } }
  assert.equal(at(value, "services", 0, "binding"), "ACTIVITY")
  assert.deepEqual(at(value, "triggers", "crons"), ["*/15 * * * *"])
  assert.equal(at(value), value)
})

test("a path that does not go gives undefined, never a throw", () => {
  const value = { a: [1], b: null }
  assert.equal(at(value, "a", 3), undefined)
  assert.equal(at(value, "a", "length"), undefined)
  assert.equal(at(value, 0), undefined)
  assert.equal(at(value, "b", "c"), undefined)
  assert.equal(at(null, "a"), undefined)
})

test("only an object's own fields are read, never its prototype's", () => {
  assert.equal(field({}, "constructor"), undefined)
  assert.equal(field({}, "toString"), undefined)
  assert.equal(field({ constructor: 1 }, "constructor"), 1)
})

test("a list, a string and a finite number are themselves, and anything else is none", () => {
  assert.deepEqual(list([1, "a"]), [1, "a"])
  assert.deepEqual(list({ 0: "a" }), [])
  assert.equal(text("a"), "a")
  assert.equal(text(1), undefined)
  assert.equal(count(1.5), 1.5)
  for (const value of [Number.NaN, Infinity, "1", null]) assert.equal(count(value), undefined, String(value))
})
