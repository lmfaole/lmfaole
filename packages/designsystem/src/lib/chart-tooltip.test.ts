import assert from "node:assert/strict"
import { test } from "node:test"

import { tooltip } from "@tanstack/charts/tooltip"

import { formatChartValue } from "./chart-format.ts"
import { datumContent, datumTooltip } from "./chart-tooltip.ts"

const same = (label: string) => label

test("the tooltip names the category and the value under the pointer", () => {
  assert.deepEqual(datumContent({ label: "1990s", value: 12 }, { valueLabel: "Plays", formatLabel: same }), {
    title: "1990s",
    rows: [{ label: "Plays", value: formatChartValue(12) }],
  })
})

test("the category is written as the chart writes it, and nothing under the pointer is an empty tooltip", () => {
  assert.equal(datumContent({ label: "2026-01", value: 1 }, { valueLabel: "Plays", formatLabel: () => "januar" }).title, "januar")
  assert.deepEqual(datumContent(undefined, { valueLabel: "Plays", formatLabel: same }), { rows: [] })
})

test("every chart uses the tanstack tooltip with this content", () => {
  const options = datumTooltip("Plays")
  assert.equal(options.use, tooltip)
  assert.equal(typeof options.content, "function")
})
