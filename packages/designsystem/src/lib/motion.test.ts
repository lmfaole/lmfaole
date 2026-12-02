// The opt-in to named view transitions: `shell.css` keys on this attribute's value, so it is pinned.
import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { transitionAttributes } from "./motion.ts"

test("an app asks for transitions with data-motion on its <html>", () => {
  assert.deepEqual(transitionAttributes(), { "data-motion": "transitions" })
})

test("shell.css answers to that attribute's value", () => {
  const css = readFileSync(join(import.meta.dirname, "..", "shell.css"), "utf8")
  assert.match(css, /:root\[data-motion~="transitions"\]/u)
})
