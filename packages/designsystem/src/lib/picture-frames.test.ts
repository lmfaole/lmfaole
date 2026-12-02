// The frames of a picture: the classes, the intrinsic sizes and the widest drawn width must describe the same frame, or the browser fetches the wrong image.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { CORNERS, DRAWN, FRAMES, LIT_SIZES, SIZES, type Ratio, type Size } from "./picture-frames.ts"

const RATIOS: readonly Ratio[] = ["poster", "square", "wide"]
const ALL_SIZES: readonly Size[] = ["row", "hero", "feature", "fill"]
const SHAPE: Readonly<Record<Ratio, number>> = { poster: 2 / 3, square: 1, wide: 460 / 215 }

test("every ratio has every size in its classes, its intrinsic size and its drawn width", () => {
  for (const ratio of RATIOS) {
    for (const table of [FRAMES, SIZES, DRAWN]) assert.deepEqual(Object.keys(table[ratio]).toSorted(), [...ALL_SIZES].toSorted(), ratio)
  }
})

test("an intrinsic size has the ratio's shape, to the nearest pixel", () => {
  for (const ratio of RATIOS) {
    for (const size of ALL_SIZES) {
      const [width, height] = SIZES[ratio][size]
      assert.ok(Math.abs(width / SHAPE[ratio] - height) <= 1, `${ratio} ${size}: ${width} × ${height}`)
    }
  }
})

test("a row's picture is drawn exactly as wide as its intrinsic size, and no frame is drawn narrower than its row", () => {
  for (const ratio of RATIOS) {
    assert.equal(DRAWN[ratio].row, SIZES[ratio].row[0], ratio)
    for (const size of ALL_SIZES) assert.ok(DRAWN[ratio][size] >= DRAWN[ratio].row, `${ratio} ${size}`)
  }
})

test("a frame's classes give it its ratio; a full-width frame fills its cell", () => {
  for (const size of ALL_SIZES) {
    assert.match(FRAMES.poster[size], /aspect-\[2\/3\]/u)
    assert.match(FRAMES.wide[size], /aspect-\[460\/215\]/u)
  }
  for (const ratio of RATIOS) for (const size of ["feature", "fill"] as const) assert.match(FRAMES[ratio][size], /\bw-full\b/u)
})

test("each shape of corners is its own, and only the page's main picture is lit", () => {
  assert.equal(new Set(Object.values(CORNERS)).size, Object.keys(CORNERS).length)
  assert.equal(CORNERS.round, "rounded-full")
  assert.deepEqual(LIT_SIZES, ["hero", "feature"])
})
