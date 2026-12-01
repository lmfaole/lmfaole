// MET's forecast for the device or the site's place, with the captured answer (lib/mock-data/yr.json): where it is asked for, what the place is
// called, and Yr's symbol codes in words.
import assert from "node:assert/strict"
import { afterEach, test } from "node:test"

import { fakeFetch } from "@lmfaole/worker/testing"

import yr from "./mock-data/yr.json" with { type: "json" }
import { describeSymbol, getForecast, hoursOf, weatherPosition } from "./yr.ts"
import { dayOf } from "./day.ts"

const SETTINGS = ["MOCK_DATA", "UPSTREAM_KEY", "UPSTREAM_URL", "WEATHER_LAT", "WEATHER_LON", "WEATHER_PLACE"]
for (const name of SETTINGS) delete process.env[name]
const realFetch = globalThis.fetch
afterEach(() => {
  for (const name of SETTINGS) delete process.env[name]
  globalThis.fetch = realFetch
})
const answering = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  globalThis.fetch = fake.fetch as typeof fetch
  return fake.calls
}
const met = (call: { url: string }) => call.url.startsWith("https://api.met.no/weatherapi/locationforecast/2.0/complete?")
const nominatim = (call: { url: string }) => call.url.startsWith("https://nominatim.openstreetmap.org/")

test("Yr's codes in words, with the showers and the thunder its codes add", () => {
  assert.equal(describeSymbol("clearsky_day"), "Klarvær")
  assert.equal(describeSymbol("lightrainshowers_night"), "Lett regn (byger)")
  assert.equal(describeSymbol("lightrainshowersandthunder_day"), "Lett regn (byger) og torden")
  assert.equal(describeSymbol("heavysnowandthunder"), "Mye snø og torden")
  assert.equal(describeSymbol("sleetshowers_polartwilight"), "Sludd (byger)")
  assert.equal(describeSymbol("somethingnew"), "Skiftende")
})

test("the weather is for the device rounded, else the site's place, else Oslo", () => {
  assert.deepEqual(weatherPosition(null), { lat: 59.91, lon: 10.75 })
  process.env.WEATHER_LAT = "69.65"
  process.env.WEATHER_LON = "18.96"
  assert.deepEqual(weatherPosition(null), { lat: 69.65, lon: 18.96 })
  assert.deepEqual(weatherPosition({ lat: 59.92345, lon: 10.75876 }), { lat: 59.92, lon: 10.76 }, "rounded, so neighbours share an answer")
})

test("without a device the forecast is the site's place, by its name, and Nominatim is not asked", async () => {
  process.env.WEATHER_PLACE = "Tromsø"
  const calls = answering([[met, () => yr.answer]])
  const forecast = await getForecast()
  assert.equal(forecast.place, "Tromsø")
  assert.deepEqual([forecast.lat, forecast.lon], [59.91, 10.75])
  assert.equal(forecast.timeseries.length, yr.answer.properties.timeseries.length)
  assert.equal(calls.length, 1)
  assert.match(calls[0]?.headers["User-Agent"] ?? "", /startside/, "MET's terms ask for a User-Agent that says who asks")
  delete process.env.WEATHER_PLACE
  assert.equal((await getForecast()).place, "Oslo")
})

test("with a device the place is Nominatim's name, or «din posisjon» when it has none", async () => {
  answering([
    [met, () => yr.answer],
    [nominatim, () => ({ address: { suburb: "Grünerløkka" } })],
  ])
  assert.equal((await getForecast({ lat: 59.9226, lon: 10.7586 })).place, "Grünerløkka")
  answering([
    [met, () => yr.answer],
    [nominatim, () => new Response("", { status: 500 })],
  ])
  assert.equal((await getForecast({ lat: 59.9226, lon: 10.7586 })).place, "din posisjon")
})

test("MET answering anything but ok is an error", async () => {
  answering([[met, () => new Response("", { status: 429 })]])
  await assert.rejects(getForecast(), /Yr svarte 429/)
})

test("the captured forecast's hours for the rest of its day, with the hourly symbol and rain", async () => {
  answering([[met, () => yr.answer]])
  const forecast = await getForecast()
  const instant = new Date(yr.capturedAt)
  const hours = hoursOf(forecast, "today", dayOf(instant), instant)
  assert.ok(hours.length > 0)
  const first = yr.answer.properties.timeseries.find((entry) => entry.time === hours[0]?.time)
  assert.deepEqual(hours[0], {
    time: first?.time,
    temperature: first?.data.instant.details.air_temperature,
    precipitation: first?.data.next_1_hours?.details.precipitation_amount,
    wind: first?.data.instant.details.wind_speed,
    symbol: first?.data.next_1_hours?.summary.symbol_code,
  })
})

test("an entry with neither the next hour nor six is dry and cloudy", () => {
  const forecast = {
    place: "Oslo",
    lat: 59.91,
    lon: 10.75,
    timeseries: [{ time: "2026-11-21T12:00:00Z", data: { instant: { details: { air_temperature: 3, wind_speed: 4 } } } }],
  }
  const instant = new Date("2026-11-21T11:30:00Z")
  assert.deepEqual(hoursOf(forecast, "today", dayOf(instant), instant), [
    { time: "2026-11-21T12:00:00Z", temperature: 3, precipitation: 0, wind: 4, symbol: "cloudy" },
  ])
})
