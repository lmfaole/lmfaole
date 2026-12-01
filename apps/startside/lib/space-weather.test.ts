// NOAA's Kp index, asked for and read (`parseKp` itself is aurora.test.ts'): a failing NOAA is an error the aurora's part shows, not an empty night.
import assert from "node:assert/strict"
import { afterEach, test } from "node:test"

import { fakeFetch } from "@lmfaole/worker/testing"
import { getKp } from "./space-weather.ts"
import { KP_URL } from "./snapshot.ts"

for (const name of ["MOCK_DATA", "UPSTREAM_KEY", "UPSTREAM_URL"]) delete process.env[name]
const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})
const answering = (answer: () => unknown) => {
  const fake = fakeFetch([[(call) => call.url === KP_URL, answer]])
  globalThis.fetch = fake.fetch as typeof fetch
  return fake.calls
}

test("NOAA's rows are read into slots, in UTC, measured or forecast", async () => {
  const calls = answering(() => [
    { time_tag: "2026-11-21T00:00:00", kp: 2.33, observed: "observed" },
    { time_tag: "2026-11-21T21:00:00", kp: 5, observed: "predicted" },
  ])
  assert.deepEqual(await getKp(), [
    { time: "2026-11-21T00:00:00.000Z", kp: 2.33, observed: true },
    { time: "2026-11-21T21:00:00.000Z", kp: 5, observed: false },
  ])
  assert.equal(calls.length, 1)
})

test("an answer that is not ok is an error, and one that is not a list is no slots", async () => {
  answering(() => new Response("", { status: 502 }))
  await assert.rejects(getKp(), /NOAA svarte 502/)
  answering(() => ({ message: "moved" }))
  assert.deepEqual(await getKp(), [])
})
