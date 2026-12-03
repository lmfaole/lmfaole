// The points of a sparkline: scaled to its own range inside the padding, and nothing where a line would say less than the number.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { SPARKLINE_MIN, sparklinePoints } from "./sparkline.ts"

test("fewer than three values, or one that is not a number, draw nothing", () => {
  assert.equal(SPARKLINE_MIN, 3)
  assert.equal(sparklinePoints([], { width: 100, height: 20 }), null)
  assert.equal(sparklinePoints([1, 2], { width: 100, height: 20 }), null)
  assert.equal(sparklinePoints([1, Number.NaN, 3], { width: 100, height: 20 }), null)
  assert.equal(sparklinePoints([1, Number.POSITIVE_INFINITY, 3], { width: 100, height: 20 }), null)
})

test("the line runs from edge to edge inside the padding, the highest value at the top", () => {
  assert.deepEqual(sparklinePoints([0, 5, 10], { width: 100, height: 20 }), [
    { x: 2, y: 18 },
    { x: 50, y: 10 },
    { x: 98, y: 2 },
  ])
})

test("it is scaled to its own range: the shape shows, not the size", () => {
  assert.deepEqual(sparklinePoints([1000, 1001, 1002], { width: 100, height: 20 }, 0), sparklinePoints([0, 1, 2], { width: 100, height: 20 }, 0))
})

test("a flat series is a line through the middle", () => {
  const points = sparklinePoints([4, 4, 4, 4], { width: 60, height: 30 })
  assert.ok(points !== null)
  assert.deepEqual(
    points.map((point) => point.y),
    [15, 15, 15, 15],
  )
})
