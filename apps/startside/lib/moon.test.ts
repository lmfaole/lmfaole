// MET's moon answer and what is said of it. sky-extra.test.ts has a phase of each name; these are the edges between them, phases outside 0–360, the
// limits of the aurora's sentence, and answers with parts missing.
import assert from "node:assert/strict"
import { test } from "node:test"

import { litFraction, moonForAurora, moonUrl, parseMoon, phaseName } from "./moon.ts"

test("the names change at the edges between the eight phases", () => {
  assert.deepEqual([11.24, 11.25, 78.75, 101.25, 168.75, 191.25, 258.75, 281.25, 348.74, 348.75].map(phaseName), [
    "Nymåne",
    "Voksende månesigd",
    "Første kvarter",
    "Voksende måne",
    "Fullmåne",
    "Minkende måne",
    "Siste kvarter",
    "Minkende månesigd",
    "Minkende månesigd",
    "Nymåne",
  ])
})

test("a phase outside 0–360 is read round the circle", () => {
  assert.equal(phaseName(360), "Nymåne")
  assert.equal(phaseName(540), "Fullmåne")
  assert.equal(phaseName(-90), "Siste kvarter")
})

test("the aurora's sentence follows how much is lit: bright, some, little, and nothing between", () => {
  assert.equal(litFraction(270).toFixed(6), "0.500000")
  // Lit 0.75 at 120° (a hair under in floating point, so 121 is the first bright one), 0.4 at about 78.5°, 0.15 at about 45.6°.
  assert.match(moonForAurora(121) ?? "", /^Sterkt/)
  assert.match(moonForAurora(119) ?? "", /^Månen lyser en del/)
  assert.match(moonForAurora(79) ?? "", /^Månen lyser en del/)
  assert.equal(moonForAurora(78), null)
  assert.equal(moonForAurora(46), null)
  assert.match(moonForAurora(45) ?? "", /^Lite måneskinn/)
  assert.match(moonForAurora(270) ?? "", /^Månen lyser en del/, "the waning moon is the same as the waxing")
})

test("an answer without a phase is nothing; a moon that neither rises nor sets that day has neither", () => {
  assert.equal(parseMoon(null), null)
  assert.equal(parseMoon({ properties: {} }), null)
  assert.equal(parseMoon({ properties: { moonphase: "180" } }), null)
  assert.deepEqual(parseMoon({ properties: { moonphase: 0, moonrise: null } }), { phase: 0, rise: null, set: null })
})

test("the address has the date and the offset, encoded", () => {
  assert.equal(
    moonUrl(69.65, 18.96, "2026-07-01", "+02:00"),
    "https://api.met.no/weatherapi/sunrise/3.0/moon?lat=69.65&lon=18.96&date=2026-07-01&offset=%2B02%3A00",
  )
})
