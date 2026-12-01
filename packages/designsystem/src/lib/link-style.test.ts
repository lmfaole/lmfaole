// The link classes every app shares: a stretched row works only if its parts agree on `data-stretched`, and a link in a list keeps its target size.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { ABOVE_STRETCH, ENTITY_LINK, LINKED_ROW, STRETCHED_LINK, STRETCHED_ROW } from "./link-style.ts"

test("a name's link is a target of at least 1.5rem and answers a press", () => {
  assert.match(ENTITY_LINK, /\bmin-h-6\b/)
  assert.match(ENTITY_LINK, /\binline-block\b/)
  assert.match(ENTITY_LINK, /active:decoration-solid/)
})

test("the stretched link covers its row: the row is the positioned box and the link's cover fills it", () => {
  assert.match(STRETCHED_ROW, /^relative\b/)
  assert.match(STRETCHED_LINK, /after:absolute/)
  assert.match(STRETCHED_LINK, /after:inset-0/)
})

test("the row's hover and focus ring follow the link marked data-stretched, which is what a stretched link must carry", () => {
  assert.match(STRETCHED_ROW, /has-\[a\[data-stretched\]:hover\]/)
  assert.match(STRETCHED_ROW, /has-\[a\[data-stretched\]:focus-visible\]:outline-2/)
})

test("whatever else is in a row is lifted above the cover, so a pointer can still reach it", () => {
  assert.match(ABOVE_STRETCH, /\bz-10\b/)
  assert.ok(LINKED_ROW.startsWith(STRETCHED_ROW), "a linked row is a stretched row")
  assert.match(LINKED_ROW, /\[&_a:not\(\[data-stretched\]\)\]:z-10/)
  assert.match(LINKED_ROW, /\[&_button\]:z-10/)
})
