import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { componentFile, componentNames } from "./testing.ts"

const source = (name: string): string => readFileSync(componentFile(name), "utf8")
const files = componentNames()

test("the page's main picture is lit, and carries the light's source with it (Foundations / Light and shadow, «Where the light goes»)", () => {
  const picture = source("internal/picture-frame")
  assert.match(picture, /lit && ["']lit-frame["']/u)
  assert.match(picture, /const lit = LIT_SIZES\.includes\(size\)/u)
  assert.match(picture, /<LightSource \/>/u)
})

test("the main picture is lit on its frame, outside the picture: nothing of the light is painted over it, except by the disc", () => {
  const css = readFileSync(join(import.meta.dirname, "light.css"), "utf8")
  const frame = css.match(/\.lit-frame \{([^}]*)\}/u)?.[1] ?? ""
  assert.match(frame, /box-shadow/u)
  assert.doesNotMatch(frame, /background|::after|::before|mix-blend/u)
  const painters = files.filter((name) => /light-sheen/u.test(source(name)))
  assert.deepEqual(painters, ["disc"], "a reflection over a picture is the disc's alone (a source's terms may forbid an overlay)")
})

test("the reader's answer about the tilt is kept, so they are not asked at every visit", () => {
  const input = readFileSync(join(import.meta.dirname, "lib", "light-input.ts"), "utf8")
  assert.match(input, /resolveTiltPreference/u, "the page's data-tilt first, then what the browser kept")
  assert.match(input, /writeTiltPreference/u)
})

test("a visitor who turned the effects off gets no WebGL context: every part that takes a slot asks first", () => {
  const takers = files.filter((name) => /acquireGlSlot\(\)/u.test(source(name)))
  assert.ok(takers.length > 0)
  for (const name of takers) {
    const text = source(name)
    const asks = text.indexOf("effectsEnabled(")
    assert.ok(asks !== -1 && asks < text.indexOf("acquireGlSlot()"), `${name} asks effectsEnabled() before it takes a GL slot`)
  }
})

test("the disc is a mesh with a thickness that reflects a studio, and it is still drawn with a slot and a CSS version", () => {
  const shader = readFileSync(join(import.meta.dirname, "lib", "disc-shader.ts"), "utf8")
  assert.match(shader, /discMesh\(/u)
  assert.match(shader, /vec3 env\(vec3 d\)/u)
  assert.match(shader, /reflect\(-V,N\)/u)
  assert.match(source("disc"), /acquireGlSlot\(\)/u)
  assert.match(source("disc"), /light-sheen/u)
})
