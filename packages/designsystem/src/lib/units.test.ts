// A measured length as rem: no length the design system writes is in pixels, and it follows the reader's text size.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { toRem } from "./units.ts"

test("a length is divided by the root's font size", () => {
  assert.equal(toRem(32, 16), "2rem")
  assert.equal(toRem(32, 20), "1.6rem")
  assert.equal(toRem(0, 16), "0rem")
  assert.equal(toRem(-8, 16), "-0.5rem")
})

test("at most four decimals, and no trailing zeros", () => {
  assert.equal(toRem(10, 3), "3.3333rem")
  assert.equal(toRem(24, 16), "1.5rem")
})

test("outside a browser the root is 16 pixels", () => {
  assert.equal(toRem(24), "1.5rem")
})
