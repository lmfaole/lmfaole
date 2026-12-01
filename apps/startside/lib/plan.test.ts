// What the front page is made of at a time of day. day.test.ts and day-settings.test.ts walk the fixed configuration; these hold the rules of
// `planFor` itself with configurations made for them: the order is the page's, never the configuration's, and each switch does one thing.
import assert from "node:assert/strict"
import { test } from "node:test"

import { DEFAULT_DAY_SETTINGS, type DaySettings } from "./day-settings.ts"
import { planFor, SECTIONS } from "./plan.ts"

const settings = (more: Partial<DaySettings>): DaySettings => ({ ...DEFAULT_DAY_SETTINGS, ...more })

test("the sections come in the page's order, whatever order the configuration lists them in", () => {
  const plan = planFor(
    { part: "arbeidsdag", weekend: false },
    settings({ show: { ...DEFAULT_DAY_SETTINGS.show, arbeidsdag: ["weather", "discussions", "alerts"] } }),
  )
  assert.deepEqual(plan.sections, ["alerts", "discussions", "weather"])
})

test("each part has its greeting, and with the greeting off there is none", () => {
  assert.deepEqual(
    (["morgen", "arbeidsdag", "kveld", "natt"] as const).map((part) => planFor({ part, weekend: false }).greeting),
    ["God morgen", "God dag", "God kveld", "God natt"],
  )
  assert.equal(planFor({ part: "kveld", weekend: false }, settings({ greeting: "off" })).greeting, null)
})

test("with the time control off it is every section, today's weather and all pull requests, weekend or not", () => {
  for (const weekend of [false, true]) {
    const plan = planFor({ part: "natt", weekend }, settings({ mode: "off" }))
    assert.deepEqual(plan, { greeting: "God natt", sections: [...SECTIONS], weatherWindow: "today", pulls: "all" })
  }
  assert.notEqual(planFor({ part: "natt", weekend: false }, settings({ mode: "off" })).sections, SECTIONS, "a copy, so a caller cannot change the order")
})

test("a weekend leaves out the work, keeps only my pull requests, and keeps today's weather until the evening", () => {
  const all = { morgen: [...SECTIONS], arbeidsdag: [...SECTIONS], kveld: [...SECTIONS], natt: [...SECTIONS] }
  const tomorrow = { morgen: "tomorrow", arbeidsdag: "tomorrow", kveld: "tomorrow", natt: "today" } as const
  const custom = settings({ show: all, weather: tomorrow })
  const morning = planFor({ part: "morgen", weekend: true }, custom)
  assert.deepEqual(morning.sections, ["alerts", "pulls", "weather"])
  assert.equal(morning.pulls, "mine")
  assert.equal(morning.weatherWindow, "today", "the configuration's tomorrow does not count before the evening")
  assert.equal(planFor({ part: "arbeidsdag", weekend: true }, custom).weatherWindow, "today")
  assert.equal(planFor({ part: "kveld", weekend: true }, custom).weatherWindow, "tomorrow")
  assert.equal(planFor({ part: "natt", weekend: true }, custom).weatherWindow, "today")
})

test("with weekends off a weekend day is planned as a weekday", () => {
  const off = settings({ weekend: "off" })
  assert.deepEqual(planFor({ part: "arbeidsdag", weekend: true }, off), planFor({ part: "arbeidsdag", weekend: false }, off))
})
