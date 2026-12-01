// How a chart says a number and how many category labels it shows: the tooltip, the table and the axis share these, so they agree.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { formatChartValue, labelStep } from "./chart-format.ts"

test("a value is Norwegian: a space between thousands, a decimal comma and a real minus", () => {
  assert.equal(formatChartValue(1234567.5), "1 234 567,5")
  assert.equal(formatChartValue(-3), "−3")
  assert.equal(formatChartValue(0), "0")
})

test("at most two decimals, rounded", () => {
  assert.equal(formatChartValue(1.004), "1")
  assert.equal(formatChartValue(2.3456), "2,35")
  assert.equal(formatChartValue(1 / 3), "0,33")
})

test("up to eight categories are all labelled, then every nth so at most eight are", () => {
  assert.equal(labelStep(0), 1)
  assert.equal(labelStep(1), 1)
  assert.equal(labelStep(8), 1)
  assert.equal(labelStep(9), 2)
  assert.equal(labelStep(12), 2)
  assert.equal(labelStep(24), 3)
  for (let count = 1; count <= 100; count += 1) assert.ok(Math.ceil(count / labelStep(count)) <= 8, String(count))
})
