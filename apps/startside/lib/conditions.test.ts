// The sources around the weather, asked for and read (each parser has its own test): where each is asked, what is not asked at all, and that a
// source that is down or answers nonsense gives the page less to say rather than an error.
import assert from "node:assert/strict"
import { afterEach, test } from "node:test"

import { fakeFetch, type Call } from "@lmfaole/worker/testing"
import { getAir, getBikes, getMoon, getNowcast, getPrices, getWarnings } from "./conditions.ts"

const SETTINGS = ["MOCK_DATA", "UPSTREAM_KEY", "UPSTREAM_URL", "WEATHER_LAT", "WEATHER_LON"]
for (const name of SETTINGS) delete process.env[name]
const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})
const answering = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  globalThis.fetch = fake.fetch as typeof fetch
  return fake.calls
}
const host = (name: string) => (call: Call) => new URL(call.url).host === name
const down = () => new Response("", { status: 503 })

const now = new Date("2026-11-21T10:00:00Z")
const grunerlokka = { lat: 59.9225, lon: 10.7585 }

test("the bikes are not asked for without a position, nor far from Oslo", async () => {
  const calls = answering([])
  assert.deepEqual(await getBikes(null), [])
  assert.deepEqual(await getBikes({ lat: 60.39, lon: 5.32 }), [])
  assert.equal(calls.length, 0)
})

test("in Oslo both feeds are asked, with the client's name, and read into the stations near", async () => {
  const calls = answering([
    [
      (call) => call.url.endsWith("/station_information.json"),
      () => ({ data: { stations: [{ station_id: "a", name: "Olaf Ryes plass", lat: 59.9229, lon: 10.7586 }] } }),
    ],
    [
      (call) => call.url.endsWith("/station_status.json"),
      () => ({ data: { stations: [{ station_id: "a", num_bikes_available: 4, num_docks_available: 8 }] } }),
    ],
  ])
  const stations = await getBikes(grunerlokka)
  assert.deepEqual(
    stations.map((one) => [one.name, one.bikes, one.docks]),
    [["Olaf Ryes plass", 4, 8]],
  )
  assert.deepEqual(
    calls.map((call) => call.headers["Client-Identifier"]),
    ["lmfaole-startside", "lmfaole-startside"],
  )
})

test("with the feeds down there are no stations, and no error", async () => {
  answering([[host("gbfs.urbansharing.com"), down]])
  assert.deepEqual(await getBikes(grunerlokka), [])
})

test("the radar, the air and the moon are asked for the rounded position, or the site's place, and are null when the source fails", async () => {
  const calls = answering([[host("api.met.no"), down]])
  assert.equal(await getNowcast({ lat: 59.92345, lon: 10.75876 }), null)
  assert.equal(await getAir(null, now), null)
  assert.equal(await getMoon(null, now), null)
  assert.deepEqual(
    calls.map((call) => new URL(call.url).searchParams.get("lat")),
    ["59.92", "59.91", "59.91"],
  )
  assert.ok(
    calls.every((call) => /startside/.test(call.headers["User-Agent"] ?? "")),
    "MET's terms ask who is asking",
  )
  answering([
    [
      host("api.met.no"),
      () => {
        throw new Error("ingen nett")
      },
    ],
  ])
  assert.equal(await getNowcast(null), null)
})

test("the moon is asked for Oslo's date and offset, and read", async () => {
  const calls = answering([[host("api.met.no"), () => ({ properties: { moonphase: 180, moonrise: { time: "2026-11-21T15:00+01:00" }, moonset: null } })]])
  // 23:30 UTC is already the next day in Oslo.
  assert.deepEqual(await getMoon(null, new Date("2026-11-21T23:30:00Z")), { phase: 180, rise: "2026-11-21T15:00+01:00", set: null })
  const url = new URL(calls[0]?.url ?? "")
  assert.deepEqual([url.pathname, url.searchParams.get("date"), url.searchParams.get("offset")], ["/weatherapi/sunrise/3.0/moon", "2026-11-22", "+01:00"])
})

test("the radar's answer is read; the air's too", async () => {
  answering([
    [
      (call) => call.url.includes("/nowcast/"),
      () => ({
        properties: {
          meta: { radar_coverage: "ok" },
          timeseries: [{ time: "2026-11-21T10:00:00Z", data: { instant: { details: { precipitation_rate: 0 } } } }],
        },
      }),
    ],
    [(call) => call.url.includes("/airqualityforecast/"), () => ({ data: { time: [{ from: "2026-11-21T12:00:00Z", variables: { AQI: { value: 2.5 } } }] } })],
  ])
  assert.deepEqual(await getNowcast(null), { coverage: "ok", points: [{ time: "2026-11-21T10:00:00Z", rate: 0 }] })
  assert.equal((await getAir(null, now))?.level, "moderate")
})

test("the prices are for the chosen area, else the position's, and null when there are none", async () => {
  const hour = { NOK_per_kWh: 0.8, time_start: "2026-11-21T00:00:00+01:00", time_end: "2026-11-21T01:00:00+01:00" }
  const calls = answering([[host("www.hvakosterstrommen.no"), (call) => (call.url.includes("2026/11-22") ? [] : [hour])]])
  assert.deepEqual(await getPrices(null, "NO4", now), { area: "NO4", chosen: true, hours: [{ start: hour.time_start, end: hour.time_end, price: 0.8 }] })
  const guessed = await getPrices({ lat: 60.39, lon: 5.32 }, null, now)
  assert.deepEqual([guessed?.area, guessed?.chosen], ["NO5", false])
  assert.equal(await getPrices(null, null, now, "2026-11-22"), null, "tomorrow before the prices are set")
  assert.deepEqual(
    calls.map((call) => new URL(call.url).pathname),
    ["/api/v1/prices/2026/11-21_NO4.json", "/api/v1/prices/2026/11-21_NO5.json", "/api/v1/prices/2026/11-22_NO1.json"],
  )
  answering([[host("www.hvakosterstrommen.no"), down]])
  assert.equal(await getPrices(null, null, now), null)
})

test("without a municipality only MET and the avalanches are asked; with one, the floods and landslides too, the most serious first", async () => {
  const met = {
    features: [
      {
        properties: { id: "m", awareness_level: "2; yellow; Moderate", event: "wind", area: "Oslo", geographicDomain: "land" },
        when: { interval: ["2026-11-21T12:00:00+00:00", "2026-11-22T06:00:00+00:00"] },
      },
    ],
  }
  const flood = [{ Id: "f", ActivityLevel: "3", ValidFrom: "2026-11-21T07:00:00", ValidTo: "2026-11-22T06:59:00" }]
  const nowhere = answering([
    [host("api.met.no"), () => met],
    [host("ws.geonorge.no"), () => ({})],
    [host("api01.nve.no"), () => []],
  ])
  assert.deepEqual(
    (await getWarnings(null, now)).map((warning) => [warning.kind, warning.level]),
    [["weather", "yellow"]],
  )
  assert.deepEqual(
    nowhere.map((call) => new URL(call.url).host),
    ["api.met.no", "ws.geonorge.no", "api01.nve.no"],
  )
  assert.ok(nowhere[2]?.url.includes("/avalanche/"))

  const calls = answering([
    [host("api.met.no"), () => met],
    [host("ws.geonorge.no"), () => ({ kommunenummer: "0301" })],
    [(call) => call.url.includes("/flood/"), () => flood],
    [host("api01.nve.no"), () => []],
  ])
  const warnings = await getWarnings(grunerlokka, now)
  assert.deepEqual(
    warnings.map((warning) => [warning.kind, warning.level]),
    [
      ["flood", "orange"],
      ["weather", "yellow"],
    ],
  )
  const nve = calls.filter(host("api01.nve.no")).map((call) => new URL(call.url).pathname)
  assert.ok(nve.some((path) => path.startsWith("/hydrology/forecast/flood/") && path.includes("/Municipality/0301/1/2026-11-21/2026-11-23")))
  assert.ok(nve.some((path) => path.startsWith("/hydrology/forecast/landslide/") && path.includes("/Municipality/0301/")))
  assert.ok(nve.some((path) => path.includes("/AvalancheWarningByCoordinates/Simple/59.92/10.76/1/2026-11-21/2026-11-23")))
})

test("with every source down there are no warnings, and no error", async () => {
  answering([[() => true, down]])
  assert.deepEqual(await getWarnings(grunerlokka, now), [])
})
