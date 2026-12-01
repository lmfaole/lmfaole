// The name of a place from Nominatim's reverse lookup, the captured answer first: the largest of the names a place has that people say, and nothing
// rather than an error when the lookup fails, since the forecast is still worth showing without it.
import assert from "node:assert/strict"
import { afterEach, test } from "node:test"

import { fakeFetch } from "@lmfaole/worker/testing"

import nominatim from "./mock-data/nominatim.json" with { type: "json" }
import { placeName } from "./place.ts"

for (const name of ["MOCK_DATA", "UPSTREAM_KEY", "UPSTREAM_URL"]) delete process.env[name]
const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})
const answering = (answer: (call: { url: string }) => unknown) => {
  const fake = fakeFetch([[() => true, answer]])
  globalThis.fetch = fake.fetch as typeof fetch
  return fake.calls
}

test("the captured answer is Oslo, asked in Norwegian for the position, with MET's kind of User-Agent", async () => {
  const calls = answering(() => nominatim)
  assert.equal(await placeName(59.92, 10.76), "Oslo")
  const url = new URL(calls[0]?.url ?? "")
  assert.equal(url.host, "nominatim.openstreetmap.org")
  assert.deepEqual([url.searchParams.get("lat"), url.searchParams.get("lon"), url.searchParams.get("accept-language")], ["59.92", "10.76", "nb"])
  assert.match(calls[0]?.headers["User-Agent"] ?? "", /startside/)
})

test("the city, else the town, the village, the suburb, the municipality, the county", async () => {
  const cases: [Record<string, string>, string][] = [
    [{ town: "Lillehammer", county: "Innlandet" }, "Lillehammer"],
    [{ village: "Reine", municipality: "Moskenes" }, "Reine"],
    [{ suburb: "Grünerløkka", municipality: "Oslo" }, "Grünerløkka"],
    [{ municipality: "Vågå", county: "Innlandet" }, "Vågå"],
    [{ county: "Finnmark" }, "Finnmark"],
  ]
  for (const [address, name] of cases) {
    answering(() => ({ address }))
    assert.equal(await placeName(60, 10), name)
  }
})

test("no address, an error from Nominatim or no answer at all is no name", async () => {
  answering(() => ({ error: "Unable to geocode" }))
  assert.equal(await placeName(0, 0), null)
  answering(() => new Response("nede", { status: 503 }))
  assert.equal(await placeName(60, 10), null)
  answering(() => {
    throw new Error("ingen nett")
  })
  assert.equal(await placeName(60, 10), null)
})
