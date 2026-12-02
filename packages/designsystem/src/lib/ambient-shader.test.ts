// The ambient backdrop's renderer needs a WebGL context, which node has not; what can be checked here is that its two halves agree: a uniform the
// JavaScript sets that the shader does not declare is a `null` location, and WebGL draws on without it, silently.
import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { createAmbientRenderer } from "./ambient-shader.ts"

const source = readFileSync(join(import.meta.dirname, "ambient-shader.ts"), "utf8")
const declared = new Set([...source.matchAll(/uniform\s+\w+\s+(\w+)\s*;/gu)].map((match) => match[1]))
const asked = [...source.matchAll(/getUniformLocation\(program, "(\w+)"\)/gu)].map((match) => match[1])

test("the four colours, the light and the aspect are declared in the shader", () => {
  assert.deepEqual([...declared].toSorted(), ["aspect", "c0", "c1", "c2", "c3", "light"])
})

test("every uniform the renderer sets is one the shader declares", () => {
  assert.deepEqual(asked.toSorted(), ["aspect", "light"])
  // The colours are asked for by index, `c${index}` for 0 to 3: the four the palette has.
  assert.match(source, /\[0, 1, 2, 3\]\.map\(\(index\) => gl\.getUniformLocation\(program, `c\$\{index\}`\)\)/u)
})

test("the position attribute the renderer binds is the vertex shader's", () => {
  assert.match(source, /attribute vec2 p;/u)
  assert.match(source, /getAttribLocation\(program, "p"\)/u)
})

test("it takes a canvas and the four colours", () => {
  assert.equal(typeof createAmbientRenderer, "function")
  assert.equal(createAmbientRenderer.length, 2)
})
