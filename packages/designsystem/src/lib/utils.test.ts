// `cn` is the one way a component joins class names; what matters to a component is that a later Tailwind class wins over an earlier one.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { cn } from "./utils.ts"

test("falsy parts are dropped and objects add the keys that are true", () => {
  assert.equal(cn("font-bold", false, null, undefined, "", { underline: true, italic: false }), "font-bold underline")
})

test("a class passed later overrides a conflicting one before it, so a caller's className wins", () => {
  assert.equal(cn("px-2 py-1", "px-4"), "py-1 px-4")
  assert.equal(cn("text-sm text-muted-foreground", "text-lg"), "text-muted-foreground text-lg")
})
