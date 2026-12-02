// How long a title may be before a head sets it smaller, and the classes that keep a long title from widening the page or being cut.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { HEAD_TITLE, LONG_TITLE, ROW_META, ROW_TITLE, titleStep } from "./long-titles.ts"

test("a title steps down past 60 characters and again past 120, not at them", () => {
  assert.deepEqual(LONG_TITLE, [60, 120])
  assert.equal(titleStep(""), 0)
  assert.equal(titleStep("a".repeat(60)), 0)
  assert.equal(titleStep("a".repeat(61)), 1)
  assert.equal(titleStep("a".repeat(120)), 1)
  assert.equal(titleStep("a".repeat(121)), 2)
})

test("the length is counted in characters a reader sees, so letters outside the BMP count once", () => {
  // Each of these is two UTF-16 units: counted by `.length` the title would step down at 31 of them.
  assert.equal(titleStep("🎙".repeat(60)), 0)
  assert.equal(titleStep("🎙".repeat(61)), 1)
})

test("a head's title is never cut, a row's is clamped, and both break a word that has nowhere to break", () => {
  assert.doesNotMatch(HEAD_TITLE, /line-clamp|truncate/u)
  assert.match(ROW_TITLE, /line-clamp-2/u)
  assert.match(ROW_META, /truncate/u)
  for (const classes of [HEAD_TITLE, ROW_TITLE]) assert.match(classes, /\[overflow-wrap:anywhere\]/u)
  for (const classes of [HEAD_TITLE, ROW_TITLE, ROW_META]) assert.match(classes, /\bmin-w-0\b/u, "it shrinks in a flex row instead of widening the page")
})
