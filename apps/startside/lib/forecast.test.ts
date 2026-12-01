// MET's forecast read into what the weather shows. day.test.ts, next-hours.test.ts and sky-extra.test.ts hold the main cases; these are the edges
// they leave: every Oslo date of a window counted in Oslo time, a day too thin for its six-hour rain, the fallbacks, and the WHO's limits.
import assert from "node:assert/strict"
import { test } from "node:test"

import { dayLabel, dayOutlook, pickHours, summariseHours, uvLevel, weatherIcon, type Timeseries } from "./forecast.ts"

const entry = (time: string, temperature = 0, one?: [string, number], six?: [string, number]): Timeseries => ({
  time,
  data: {
    instant: { details: { air_temperature: temperature, wind_speed: 2 } },
    ...(one === undefined ? {} : { next_1_hours: { summary: { symbol_code: one[0] }, details: { precipitation_amount: one[1] } } }),
    ...(six === undefined ? {} : { next_6_hours: { summary: { symbol_code: six[0] }, details: { precipitation_amount: six[1] } } }),
  },
})
const hours = (from: string, count: number): Timeseries[] =>
  Array.from({ length: count }, (_, index) => entry(new Date(Date.parse(from) + index * 3_600_000).toISOString(), index))

test("today is every other entry from the hour now, up to Oslo's midnight", () => {
  // 18:00 Oslo (CET) on the 20th to 05:00 on the 21st; it is 19:30 in Oslo, so the hour since 18:30 still counts and 23:00Z is the next day.
  const series = hours("2026-11-20T17:00:00Z", 12)
  const picked = pickHours(series, "today", "2026-11-20", new Date("2026-11-20T18:30:00Z"))
  assert.deepEqual(
    picked.map((one) => one.time),
    ["2026-11-20T18:00:00.000Z", "2026-11-20T20:00:00.000Z", "2026-11-20T22:00:00.000Z"],
  )
})

test("tomorrow is the next Oslo date, every third Oslo hour, whatever time it is now", () => {
  const series = hours("2026-11-20T22:00:00Z", 26)
  const picked = pickHours(series, "tomorrow", "2026-11-20", new Date("2026-11-21T12:00:00Z"))
  assert.equal(picked[0]?.time, "2026-11-20T23:00:00.000Z", "00:00 in Oslo")
  assert.equal(picked.length, 8)
})

test("a day with fewer than three six-hour entries has its rain added from the hours; one with nothing is null", () => {
  const thin = [entry("2026-11-24T11:00:00Z", 4, ["rain", 0.25], ["rain", 9]), entry("2026-11-24T12:00:00Z", 6, ["cloudy", 0.11])]
  assert.deepEqual(dayOutlook(thin, "2026-11-24"), { date: "2026-11-24", min: 4, max: 6, precipitation: 0.4, symbol: "rain" })
  assert.equal(dayOutlook(thin, "2026-11-25"), null)
})

test("the day's symbol is midday's six-hour one, else its hourly one, else the first entry's, else cloudy", () => {
  assert.equal(dayOutlook([entry("2026-11-24T05:00:00Z", 1, ["snow", 0])], "2026-11-24")?.symbol, "snow")
  assert.equal(dayOutlook([entry("2026-11-24T11:00:00Z", 1, ["fair_day", 0])], "2026-11-24")?.symbol, "fair_day")
  assert.equal(dayOutlook([entry("2026-11-24T11:00:00Z")], "2026-11-24")?.symbol, "cloudy")
})

test("nothing to sum is nothing; the sum is the lowest, the highest, all the rain and the strongest wind", () => {
  assert.equal(summariseHours([]), null)
  assert.deepEqual(
    summariseHours([
      { time: "a", temperature: -1, precipitation: 0.5, wind: 3 },
      { time: "b", temperature: 2, precipitation: 0, wind: 7 },
      { time: "c", temperature: 0, precipitation: 1.5, wind: 4 },
    ]),
    { min: -1, max: 2, rain: 2, wind: 7 },
  )
})

test("the polar twilight is read as the day, and an unknown code is the general weather icon", () => {
  assert.equal(weatherIcon("clearsky_polartwilight"), "sun")
  assert.equal(weatherIcon("fair_polartwilight"), "weather")
  assert.equal(weatherIcon("somethingnew_night"), "clouds")
  assert.equal(weatherIcon("lightsnowshowers_night"), "snow")
})

test("UV is rounded before it is named, and only from moderate is there advice", () => {
  assert.deepEqual(
    [2.49, 2.5, 5.49, 5.5, 7.5, 10.49, 10.5].map((uv) => uvLevel(uv).name),
    ["Lav", "Moderat", "Moderat", "Høy", "Svært høy", "Svært høy", "Ekstrem"],
  )
  assert.equal(uvLevel(1).advice, null)
  assert.ok(uvLevel(3).advice !== null)
})

test("tomorrow is counted across a month and a year", () => {
  assert.equal(dayLabel("2026-12-01", "2026-11-30"), "I morgen")
  assert.equal(dayLabel("2027-01-01", "2026-12-31"), "I morgen")
  assert.notEqual(dayLabel("2027-01-02", "2026-12-31"), "I morgen")
})
