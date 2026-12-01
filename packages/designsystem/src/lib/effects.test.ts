// Whether the drawn effects are on: the decision is the nearest `data-effects`, then the root's. Node has no DOM, so the two members it reads (the root's
// dataset and an element's `closest`) are given by small stand-ins; `Object.setPrototypeOf` hands them over without a type assertion.
import { strict as assert } from "node:assert"
import { afterEach, test } from "node:test"

import { effectsEnabled } from "./effects.ts"

const setRoot = (effects?: string) =>
  Object.defineProperty(globalThis, "document", { value: { documentElement: { dataset: effects === undefined ? {} : { effects } } }, configurable: true })

/** An element whose nearest `[data-effects]` says `scoped`, or that has none above it. */
const inside = (scoped?: string): Element =>
  Object.setPrototypeOf({ closest: () => (scoped === undefined ? null : { getAttribute: () => scoped }) }, Object.prototype)

afterEach(() => {
  Reflect.deleteProperty(globalThis, "document")
})

test("on the server the effects are on", () => {
  assert.equal(effectsEnabled(), true)
  assert.equal(effectsEnabled(inside("off")), true, "there is nothing to draw on the server, so nothing to turn off")
})

test("the root's off turns them off; anything else, or nothing, leaves them on", () => {
  setRoot("off")
  assert.equal(effectsEnabled(), false)
  setRoot("on")
  assert.equal(effectsEnabled(), true)
  setRoot()
  assert.equal(effectsEnabled(), true)
})

test("the nearest data-effects wins over the root's, either way", () => {
  setRoot("off")
  assert.equal(effectsEnabled(inside("on")), true)
  assert.equal(effectsEnabled(inside()), false, "with none above it the root decides")
  assert.equal(effectsEnabled(null), false)
  setRoot()
  assert.equal(effectsEnabled(inside("off")), false)
})
