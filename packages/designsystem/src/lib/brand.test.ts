// The brand's closed set of hues and its glyphs: the hues are the only values `data-brand` may take, and every glyph is drawable data.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { APP_GLYPHS, BRAND_HUES, brandAttributes } from "./brand.ts"

test("a hue is set on <html> as data-brand, and the set is closed and has no repeats", () => {
  assert.deepEqual(brandAttributes("violet"), { "data-brand": "violet" })
  assert.equal(new Set(BRAND_HUES).size, BRAND_HUES.length)
  for (const hue of BRAND_HUES) assert.match(hue, /^[a-z]+$/u, "a hue is named for its colour, one word")
})

test("every glyph has paths, each with a path and a fill that follows the text colour or is none", () => {
  const entries = Object.entries(APP_GLYPHS)
  assert.ok(entries.length > 0)
  for (const [name, paths] of entries) {
    assert.ok(paths.length > 0, `${name} has no paths`)
    for (const path of paths) {
      assert.match(path.d, /^M/u, `${name}: a path starts with a move`)
      assert.ok(["currentColor", "none"].includes(path.fill), `${name}: fill ${path.fill} is a colour of its own`)
      if (path.stroke !== undefined) assert.ok(["currentColor", "none"].includes(path.stroke), `${name}: stroke ${path.stroke} is a colour of its own`)
    }
  }
})
