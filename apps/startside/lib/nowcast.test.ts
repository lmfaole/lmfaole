// MET's Nowcast read into a sentence for the next ninety minutes. sky-extra.test.ts has a case of each kind; these are the edges: points with parts
// missing, what is already past, the drizzle under `WET`, and the strengths.
import assert from "node:assert/strict"
import { test } from "node:test"

import { nowcastUrl, parseNowcast, rainSummary, WET, type Nowcast } from "./nowcast.ts"

const now = new Date("2026-11-21T10:00:00Z")
const at = (minutes: number): string => new Date(now.getTime() + minutes * 60_000).toISOString()
const cast = (points: [number, number][]): Nowcast => ({ coverage: "ok", points: points.map(([minutes, rate]) => ({ time: at(minutes), rate })) })

test("points without a time or a rate are left out, and a missing coverage is taken as ok", () => {
  const nowcast = parseNowcast({
    properties: {
      timeseries: [
        { time: at(0), data: { instant: { details: { precipitation_rate: 0.3 } } } },
        { time: at(5), data: { instant: { details: {} } } },
        { data: { instant: { details: { precipitation_rate: 1 } } } },
        { time: at(10) },
      ],
    },
  })
  assert.deepEqual(nowcast, { coverage: "ok", points: [{ time: at(0), rate: 0.3 }] })
  assert.deepEqual(parseNowcast({ properties: {} }), { coverage: "ok", points: [] })
  assert.equal(parseNowcast({}), null)
})

test("what is more than five minutes past is not ahead, and with nothing ahead there is no sentence", () => {
  assert.equal(rainSummary(cast([[-10, 3]]), now), null)
  assert.equal(rainSummary(cast([]), now), null)
  assert.equal(
    rainSummary(
      cast([
        [-4, 3],
        [5, 0],
      ]),
      now,
    )?.kind,
    "stops",
  )
})

test("drizzle under WET is dry, and the strength is said by the heaviest rate", () => {
  assert.equal(
    rainSummary(
      cast([
        [0, WET / 2],
        [90, WET / 2],
      ]),
      now,
    )?.text,
    "Opphold de neste 90 min",
  )
  assert.equal(
    rainSummary(
      cast([
        [0, 0],
        [15, WET],
      ]),
      now,
    )?.text,
    "Litt nedbør om 15 min",
  )
  assert.equal(
    rainSummary(
      cast([
        [0, 0],
        [15, 1],
        [20, 4.9],
      ]),
      now,
    )?.text,
    "Nedbør om 15 min",
  )
  assert.equal(
    rainSummary(
      cast([
        [0, 0],
        [15, 1],
        [20, 5],
      ]),
      now,
    )?.text,
    "Kraftig nedbør om 15 min",
  )
})

test("minutes are rounded to five, and never before now", () => {
  assert.deepEqual(
    rainSummary(
      cast([
        [-3, 0],
        [12, 2],
      ]),
      now,
    ),
    { kind: "starts", text: "Nedbør om 10 min", minutes: 10, heaviest: 2 },
  )
  assert.equal(
    rainSummary(
      cast([
        [-3, 2],
        [-2, 0],
      ]),
      now,
    )?.minutes,
    0,
  )
})

test("the address asks the complete Nowcast for the position", () => {
  assert.equal(nowcastUrl(59.91, 10.75), "https://api.met.no/weatherapi/nowcast/2.0/complete?lat=59.91&lon=10.75")
})
