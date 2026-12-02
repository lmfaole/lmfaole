/**
 * A guide is written in MDX in the documentation portal and drawn by `PROSE` (README, «Prose»): the text never sets its own look, its
 * headings are the page's sections and never a second `h1`, and a link out is marked. These pin the choices that make that so.
 */

import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

const source = readFileSync(join(import.meta.dirname, "components/prose/prose.tsx"), "utf8")

test("a guide's text starts at h2: the page's title is the only h1", () => {
  assert.doesNotMatch(source, /h1:|<h1|level=\{1\}/u)
  assert.match(source, /h2: /u)
})

test("a heading of the text is a Heading in a section's look, so the page's outline and its looks stay the design system's", () => {
  assert.match(source, /<Heading level=\{2\} look="part"/u)
  assert.match(source, /<Heading level=\{3\} look="section"/u)
})

test("a link to another site is a TextLink external, so it is marked and read as external", () => {
  assert.match(source, /<TextLink href=\{href\} external>/u)
})

test("a block of code is one box: the inline look is turned off inside it", () => {
  assert.match(source, /\[&_code\]:bg-transparent/u)
})

test("the text takes no class, style or colour of its own: only the design system's tokens", () => {
  assert.doesNotMatch(source, /(?:className|class|style)\?:/u)
  assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/u)
})
