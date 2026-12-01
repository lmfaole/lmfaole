// The shared formats: Oslo's time zone wherever the Worker runs (in UTC), and the degree sign with a real minus.
import assert from "node:assert/strict"
import { test } from "node:test"

import { clock, dateLine, degrees, long, number, osloOffset, osloOffsetMinutes, short } from "./format.ts"

test("a temperature is rounded, with the minus sign and never a minus zero", () => {
  assert.deepEqual([-3.4, -0.4, -0.5, 0, 0.5, 12.6].map(degrees), ["−3°", "0°", "0°", "0°", "1°", "13°"])
  assert.ok(!degrees(-7).includes("-"), "the minus sign, not a hyphen")
})

test("Oslo's offset is an hour in winter and two in summer, changing on the last Sundays of March and October", () => {
  assert.equal(osloOffsetMinutes(new Date("2026-01-15T12:00:00Z")), 60)
  assert.equal(osloOffsetMinutes(new Date("2026-07-15T12:00:00Z")), 120)
  assert.equal(osloOffsetMinutes(new Date("2026-03-29T00:59:00Z")), 60)
  assert.equal(osloOffsetMinutes(new Date("2026-03-29T01:00:00Z")), 120)
  assert.equal(osloOffsetMinutes(new Date("2026-10-25T00:59:00Z")), 120)
  assert.equal(osloOffsetMinutes(new Date("2026-10-25T01:00:00Z")), 60)
  assert.equal(osloOffset(new Date("2026-01-15T12:00:00Z")), "+01:00")
  assert.equal(osloOffset(new Date("2026-07-15T12:00:00Z")), "+02:00")
})

test("the dates and the clock are Oslo's, in Norwegian", () => {
  // 23:30 UTC on 31 December is already the new year in Oslo.
  const instant = new Date("2026-12-31T23:30:00Z")
  assert.equal(clock.format(instant), "00:30")
  // The punctuation and the spaces are the ICU's of the runtime, and differ between versions: the words and the figures are what is held.
  assert.match(long.format(instant), /^1\.? januar 2027$/)
  assert.match(dateLine.format(instant), /^fredag 1\.? januar$/)
  assert.match(short.format(instant), /^1\.? jan\.?$/)
  assert.match(number.format(1234.56), /^1\s?234,6$/)
})
