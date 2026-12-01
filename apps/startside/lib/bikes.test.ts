// Oslo Bysykkel's two feeds read into the stations near a position. sky-extra.test.ts has the main case; these are the decisions around it: what is
// not installed, GBFS's 0 and 1 for false and true, the limit, and feeds with parts missing.
import assert from "node:assert/strict"
import { test } from "node:test"

import { BIKE_RADIUS, bikeLine, metresBetween, nearbyBikes } from "./bikes.ts"

const here = { lat: 59.9225, lon: 10.7585 }
// About 11 m north for each 0.0001° of latitude.
const station = (id: string, north: number, name?: string) => ({
  station_id: id,
  ...(name === undefined ? {} : { name }),
  lat: here.lat + north,
  lon: here.lon,
})
const state = (id: string, more: Record<string, unknown> = {}) => ({ station_id: id, num_bikes_available: 2, num_docks_available: 5, ...more })

test("the distance is zero to itself, the same both ways, and about 111 km a degree of latitude", () => {
  assert.equal(metresBetween(here, here), 0)
  const other = { lat: 60.39, lon: 5.32 }
  assert.equal(metresBetween(here, other), metresBetween(other, here))
  assert.ok(Math.abs(metresBetween({ lat: 59, lon: 10 }, { lat: 60, lon: 10 }) - 111_195) < 10)
})

test("a station not installed is left out, whether GBFS says false or 0", () => {
  const information = { data: { stations: [station("a", 0.0001), station("b", 0.0002), station("c", 0.0003)] } }
  const status = { data: { stations: [state("a", { is_installed: false }), state("b", { is_installed: 0 }), state("c", { is_installed: 1 })] } }
  assert.deepEqual(
    nearbyBikes(information, status, here).map((one) => one.id),
    ["c"],
  )
})

test("renting and returning are open unless GBFS says they are not, as 0 or false", () => {
  const information = { data: { stations: [station("a", 0.0001), station("b", 0.0002)] } }
  const status = { data: { stations: [state("a"), state("b", { is_renting: 0, is_returning: false })] } }
  const [open, closed] = nearbyBikes(information, status, here)
  assert.deepEqual([open?.renting, open?.returning, closed?.renting, closed?.returning], [true, true, false, false])
  assert.equal(bikeLine(closed!), "utlån stengt · innlevering stengt")
})

test("at most the limit, nearest first; outside the radius is out; the name falls back to the id and the counts to 0", () => {
  const information = { data: { stations: [station("far", 0.004), station("c", 0.003), station("a", 0.001), station("b", 0.002, "B")] } }
  const status = { data: { stations: ["far", "a", "b", "c"].map((id) => ({ station_id: id })) } }
  const stations = nearbyBikes(information, status, here, BIKE_RADIUS, 2)
  assert.deepEqual(
    stations.map((one) => [one.id, one.name, one.bikes, one.docks]),
    [
      ["a", "a", 0, 0],
      ["b", "B", 0, 0],
    ],
  )
  assert.equal(stations[0]?.distance, Math.round(metresBetween(here, { lat: here.lat + 0.001, lon: here.lon })))
  assert.equal(nearbyBikes(information, status, here, 400, 10).length, 3)
})

test("a station without a position or a status, and feeds that are not there, give nothing", () => {
  const status = { data: { stations: [state("a"), state("b")] } }
  assert.deepEqual(nearbyBikes({ data: { stations: [{ station_id: "a", name: "Uten posisjon" }, station("x", 0.0001)] } }, status, here), [])
  assert.deepEqual(nearbyBikes(null, status, here), [])
  assert.deepEqual(nearbyBikes({ data: { stations: [station("a", 0.0001)] } }, null, here), [])
})

test("one bike and one dock are said in the singular", () => {
  assert.equal(bikeLine({ bikes: 1, docks: 1, renting: true, returning: true }), "1 sykkel · 1 ledig plass")
  assert.equal(bikeLine({ bikes: 0, docks: 0, renting: true, returning: true }), "ingen sykler · ingen ledige plasser")
})
