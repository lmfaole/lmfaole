// The chart's grey and heat steps: the strengths are what `theme-contrast.test.ts` checks for 3:1, so the steps a chart can ask for are pinned here.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { GREY_STEPS, HEAT_SHADES, greyStep, heatColour } from "./chart-colors.ts"

test("a grey step is the foreground at a strength over the page", () => {
  assert.equal(greyStep(66), "color-mix(in oklab, var(--foreground) 66%, transparent)")
})

test("the steps fall from full strength, and the heat steps rise to it", () => {
  assert.equal(GREY_STEPS[0], 100)
  assert.deepEqual(
    [...GREY_STEPS].toSorted((a, b) => b - a),
    [...GREY_STEPS],
  )
  assert.equal(HEAT_SHADES.at(-1), 100)
  assert.deepEqual(
    [...HEAT_SHADES].toSorted((a, b) => a - b),
    [...HEAT_SHADES],
  )
})

test("heat level 1 to 4 is a step of strength; 0 and anything past the steps has no fill", () => {
  assert.equal(heatColour(1), greyStep(44))
  assert.equal(heatColour(4), greyStep(100))
  assert.equal(heatColour(0), undefined)
  assert.equal(heatColour(5), undefined)
  assert.equal(heatColour(-1), undefined)
})
