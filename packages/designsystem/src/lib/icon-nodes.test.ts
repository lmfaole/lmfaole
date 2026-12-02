// The generated icon shapes as data: `icons.test.ts` checks the set against its source; this checks that each shape is one `Icon` can draw as it is.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { ICON_GROUPS, ICON_NODES, MIRRORED_ICONS } from "./icon-nodes.ts"

const shapes = Object.entries(ICON_NODES).flatMap(([name, nodes]) => nodes.map(([tag, attributes]) => ({ name, tag, attributes: Object.entries(attributes) })))

/** What each tag needs to be drawn at all; an attribute left out is drawn as 0, a shape that silently vanishes. */
const REQUIRED: Readonly<Record<string, readonly string[]>> = {
  path: ["d"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  line: ["x1", "y1", "x2", "y2"],
  rect: ["width", "height"],
  polyline: ["points"],
  polygon: ["points"],
}

test("every shape has what its tag needs", () => {
  assert.ok(shapes.length > 0)
  for (const { name, tag, attributes } of shapes) {
    const keys = attributes.map(([key]) => key)
    for (const key of REQUIRED[tag] ?? []) assert.ok(keys.includes(key), `${name}: a ${tag} without ${key}`)
  }
})

test("every number is on the 24 × 24 grid", () => {
  for (const { name, tag, attributes } of shapes) {
    for (const [key, value] of attributes) {
      if (key === "d" || key === "points" || key === "fill") continue
      assert.match(value, /^(?:\d+(?:\.\d+)?|\.\d+)$/u, `${name}: ${tag} ${key}="${value}"`)
      assert.ok(Number(value) <= 24, `${name}: ${tag} ${key}="${value}" is off the grid`)
    }
  }
})

test("the colour and the stroke are the stylesheet's: a shape is at most filled with the text colour", () => {
  for (const { name, attributes } of shapes) {
    for (const [key, value] of attributes) {
      assert.ok(!["stroke", "stroke-width", "class", "style"].includes(key), `${name} sets ${key}`)
      if (key === "fill") assert.equal(value, "currentColor", name)
    }
  }
})

test("the groups have names of their own, and a mirrored meaning is listed once", () => {
  const names = ICON_GROUPS.map(([group]) => group)
  assert.equal(new Set(names).size, names.length)
  assert.equal(new Set(MIRRORED_ICONS).size, MIRRORED_ICONS.length)
})
