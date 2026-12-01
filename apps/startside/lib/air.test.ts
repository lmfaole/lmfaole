// MET's air quality answer read into the worst hour of the rest of today. sky-extra.test.ts has the main case; these are the edges: the hours that are
// gone or belong to tomorrow, an index too low to name a cause, and answers with parts missing.
import assert from "node:assert/strict"
import { test } from "node:test"

import { AIR_LEVEL_NAMES, airLevel, airUrl, parseAir } from "./air.ts"

const now = new Date("2026-11-21T10:30:00Z")
const hour = (from: string, aqi: number | undefined, more: Record<string, number> = {}) => ({
  from,
  variables: {
    ...(aqi === undefined ? {} : { AQI: { value: aqi } }),
    ...Object.fromEntries(Object.entries(more).map(([key, value]) => [key, { value }])),
  },
})

test("the level's edges are MET's: 2, 3 and 4 start a level, and every level has a name", () => {
  assert.deepEqual([0, 1.99, 2, 2.99, 3, 3.99, 4, 9].map(airLevel), ["low", "low", "moderate", "moderate", "high", "high", "very-high", "very-high"])
  for (const level of ["low", "moderate", "high", "very-high"] as const) assert.ok(AIR_LEVEL_NAMES[level].length > 0)
})

test("the hour now still counts, an hour gone does not, and neither does tomorrow (Oslo time)", () => {
  const air = parseAir(
    {
      data: {
        time: [
          hour("2026-11-21T09:00:00Z", 4),
          hour("2026-11-21T10:00:00Z", 2.2),
          hour("2026-11-21T22:00:00Z", 1),
          // 23:00 UTC is already the 22nd in Oslo.
          hour("2026-11-21T23:00:00Z", 3.9),
        ],
      },
    },
    now,
  )
  assert.equal(air?.aqi, 2.2)
  assert.equal(air?.time, "2026-11-21T10:00:00Z")
  assert.deepEqual(
    air?.hours.map((one) => one.time),
    ["2026-11-21T10:00:00Z", "2026-11-21T22:00:00Z"],
  )
})

test("no cause is named while no pollutant is at a moderate level itself", () => {
  const air = parseAir({ data: { time: [hour("2026-11-21T12:00:00Z", 1.9, { AQI_pm10: 1.9, AQI_no2: 1.2 })] } }, now)
  assert.equal(air?.cause, null)
  assert.equal(air?.level, "low")
  const pm = parseAir({ data: { time: [hour("2026-11-21T12:00:00Z", 3.1, { AQI_pm10: 2.5, AQI_pm25: 3.1, AQI_no2: 1 })] } }, now)
  assert.equal(pm?.cause, "fint svevestøv (PM2,5)")
})

test("the place is the superlocation, else the location, else none", () => {
  const time = [hour("2026-11-21T12:00:00Z", 2)]
  assert.equal(parseAir({ meta: { superlocation: { name: "Sagene" }, location: { name: "Bjølsen" } }, data: { time } }, now)?.place, "Sagene")
  assert.equal(parseAir({ meta: { location: { name: "Bjølsen" } }, data: { time } }, now)?.place, "Bjølsen")
  assert.equal(parseAir({ data: { time } }, now)?.place, null)
})

test("an hour without an index or a time is skipped, and an answer without any is nothing", () => {
  const air = parseAir(
    { data: { time: [{ variables: { AQI: { value: 4 } } }, hour("2026-11-21T12:00:00Z", undefined), hour("2026-11-21T13:00:00Z", 2)] } },
    now,
  )
  assert.deepEqual(air?.hours, [{ time: "2026-11-21T13:00:00Z", aqi: 2 }])
  assert.equal(parseAir(null, now), null)
  assert.equal(parseAir({}, now), null)
  assert.equal(parseAir({ data: { time: [hour("2026-11-21T12:00:00Z", undefined)] } }, now), null)
})

test("the address asks MET for the position", () => {
  assert.equal(airUrl(59.91, 10.75), "https://api.met.no/weatherapi/airqualityforecast/0.1/?lat=59.91&lon=10.75")
})
