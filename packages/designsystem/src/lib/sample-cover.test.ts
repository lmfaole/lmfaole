// The sample cover is drawn on a canvas, which node has not; what is pinned is the promise that it never throws where there is none.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { sampleCover } from "./sample-cover.ts"

test("without a canvas there is no cover, and no error", () => {
  const from: Element = Object.setPrototypeOf({}, Object.prototype)
  assert.equal(sampleCover(from), null)
  assert.equal(sampleCover(from, 64), null)
})
