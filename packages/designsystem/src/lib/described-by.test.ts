import assert from "node:assert/strict"
import { test } from "node:test"

import { describedBy } from "./described-by.ts"

test("the ids that are there, in order, one space between", () => {
  assert.equal(describedBy(["name-hint", "name-error"]), "name-hint name-error")
  assert.equal(describedBy([null, "name-error"]), "name-error")
})

test("nothing to point to is no attribute at all, not an empty one", () => {
  assert.equal(describedBy([null, null]), undefined)
  assert.equal(describedBy([]), undefined)
})
