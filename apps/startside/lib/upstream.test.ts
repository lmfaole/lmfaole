// How a source is asked: straight from the page where there is no relay key (as in `next dev`), through the relay where there is, from the fixtures
// with MOCK_DATA=1, and kept in the edge cache where the Worker has one. The cache here is a Map behind Cache's two methods, put on `caches.default`
// as the Worker has it; the KV snapshot needs the Worker's context and is lib/snapshot.test.ts'.
import assert from "node:assert/strict"
import { afterEach, test } from "node:test"

import { fakeFetch } from "@lmfaole/worker/testing"
import { throughRelay, upstream } from "./upstream.ts"

const SETTINGS = ["MOCK_DATA", "UPSTREAM_KEY", "UPSTREAM_URL"]
const realFetch = globalThis.fetch
const scope = globalThis as unknown as { caches?: unknown }

afterEach(() => {
  for (const name of SETTINGS) delete process.env[name]
  globalThis.fetch = realFetch
  delete scope.caches
})
for (const name of SETTINGS) delete process.env[name]

const answering = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes)
  globalThis.fetch = fake.fetch as typeof fetch
  return fake.calls
}

/** The edge cache: what is kept, by the request's address; `age` makes everything kept older, as time would. */
function edgeCache() {
  const kept = new Map<string, Response>()
  const cache = {
    match: async (request: Request) => kept.get(request.url)?.clone(),
    put: async (request: Request, response: Response) => void kept.set(request.url, response.clone()),
  }
  scope.caches = { default: cache }
  return {
    kept,
    age(seconds: number) {
      for (const [key, response] of kept) {
        const headers = new Headers(response.headers)
        headers.set("X-Fetched-At", String(Number(headers.get("X-Fetched-At")) - seconds * 1000))
        kept.set(key, new Response(response.body, { status: response.status, headers }))
      }
    },
  }
}

test("without a relay key the source is asked itself, with the headers and Next's revalidate", async () => {
  const calls = answering([[() => true, () => ({ ok: true })]])
  const response = await upstream("https://api.met.no/x", { headers: { "User-Agent": "startside" }, revalidate: 300 })
  assert.deepEqual(await response.json(), { ok: true })
  assert.equal(throughRelay(), false)
  assert.equal(calls.length, 1)
  assert.equal(calls[0]?.url, "https://api.met.no/x")
  assert.deepEqual(calls[0]?.headers, { "User-Agent": "startside" })
})

test("a JSON body is a POST with its Content-Type; a text body is a POST as it is", async () => {
  const seen: RequestInit[] = []
  globalThis.fetch = (async (_input: string, init: RequestInit) => {
    seen.push(init)
    return Response.json({})
  }) as typeof fetch
  await upstream("https://api.github.com/graphql", { json: { query: "{ viewer { login } }" }, revalidate: 60 })
  await upstream("https://example.org/form", { body: "a=1", headers: { "Content-Type": "application/x-www-form-urlencoded" }, revalidate: 60 })
  assert.deepEqual(
    seen.map((init) => [init.method, init.body, init.headers]),
    [
      ["POST", '{"query":"{ viewer { login } }"}', { "Content-Type": "application/json" }],
      ["POST", "a=1", { "Content-Type": "application/x-www-form-urlencoded" }],
    ],
  )
})

test("with a relay key it goes through the relay's address with the key, and never with a token of its own", async () => {
  process.env.UPSTREAM_KEY = "nøkkel"
  process.env.UPSTREAM_URL = "https://relay.example/"
  const calls = answering([[() => true, () => []]])
  await upstream("https://api.github.com/search/issues?q=is%3Apublic", { headers: { Authorization: "Bearer hemmelig" }, revalidate: 60 })
  assert.equal(throughRelay(), true)
  assert.equal(calls[0]?.url, "https://relay.example/api.github.com/search/issues?q=is%3Apublic")
  assert.deepEqual(calls[0]?.headers, { "X-Upstream-Key": "nøkkel" })
})

test("with MOCK_DATA=1 nothing is fetched and the fixtures answer, even with an edge cache", async () => {
  process.env.MOCK_DATA = "1"
  const calls = answering([])
  const { kept } = edgeCache()
  const response = await upstream("https://nominatim.openstreetmap.org/reverse?lat=59.91&lon=10.75", { revalidate: 86_400 })
  assert.equal(response.ok, true)
  assert.ok(typeof ((await response.json()) as { address?: unknown }).address === "object")
  assert.equal(calls.length, 0)
  assert.equal(kept.size, 0)
})

test("a good answer is kept and asked again only when it is too old", async () => {
  let count = 0
  const calls = answering([[() => true, () => ({ count: ++count })]])
  const cache = edgeCache()
  const ask = async () => (await (await upstream("https://api.met.no/x", { revalidate: 60, staleFor: 30 })).json()) as { count: number }
  assert.deepEqual(await ask(), { count: 1 })
  assert.deepEqual(await ask(), { count: 1 }, "fresh: from the cache")
  // Stale: shown at once. The refresh behind it needs the Worker's context, which a test has not, so nothing is asked.
  cache.age(70)
  assert.deepEqual(await ask(), { count: 1 })
  assert.equal(calls.length, 1)
  // Expired: asked again, and waited for.
  cache.age(30)
  assert.deepEqual(await ask(), { count: 2 })
  assert.equal(calls.length, 2)
})

test("a source's own Expires keeps the answer longer than revalidate", async () => {
  const calls = answering([[() => true, () => Response.json({}, { headers: { Expires: new Date(Date.now() + 3_600_000).toUTCString() } })]])
  const cache = edgeCache()
  await upstream("https://api.met.no/forecast", { revalidate: 60 })
  cache.age(600)
  await upstream("https://api.met.no/forecast", { revalidate: 60 })
  assert.equal(calls.length, 1)
})

test("an answer that is not ok is passed on and never kept", async () => {
  const calls = answering([[() => true, () => new Response("nede", { status: 503 })]])
  const { kept } = edgeCache()
  assert.equal((await upstream("https://api.met.no/x", { revalidate: 60 })).status, 503)
  assert.equal((await upstream("https://api.met.no/x", { revalidate: 60 })).status, 503)
  assert.equal(kept.size, 0)
  assert.equal(calls.length, 2)
})

test("204 is kept as what it was, with no body", async () => {
  const calls = answering([[() => true, () => new Response(null, { status: 204 })]])
  edgeCache()
  for (let i = 0; i < 2; i++) {
    const response = await upstream("https://api.example.org/now-playing", { revalidate: 60 })
    assert.equal(response.status, 204)
    assert.equal(await response.text(), "")
  }
  assert.equal(calls.length, 1)
})

test("an expired answer is asked for with its time, and a 304 gives the kept answer again", async () => {
  const modified = "Sat, 21 Nov 2026 10:00:00 GMT"
  const calls = answering([
    [(call) => call.headers["If-Modified-Since"] === modified, () => new Response(null, { status: 304 })],
    [() => true, () => Response.json({ forecast: 1 }, { headers: { "Last-Modified": modified } })],
  ])
  const cache = edgeCache()
  await upstream("https://api.met.no/forecast", { revalidate: 60, staleFor: 0 })
  cache.age(120)
  const again = await upstream("https://api.met.no/forecast", { revalidate: 60, staleFor: 0 })
  assert.deepEqual(await again.json(), { forecast: 1 })
  assert.equal(calls.length, 2)
  assert.equal(calls[1]?.headers["If-Modified-Since"], modified)
  // The 304 made the kept answer good again.
  await upstream("https://api.met.no/forecast", { revalidate: 60, staleFor: 0 })
  assert.equal(calls.length, 2)
})

test("the same address with another body is another question", async () => {
  const calls = answering([[() => true, (call) => ({ q: call.body?.variables.q })]])
  edgeCache()
  const ask = async (q: string) => (await upstream("https://api.github.com/graphql", { json: { query: "x", variables: { q } }, revalidate: 60 })).json()
  assert.deepEqual(await ask("a"), { q: "a" })
  assert.deepEqual(await ask("b"), { q: "b" })
  assert.deepEqual(await ask("a"), { q: "a" })
  assert.equal(calls.length, 2)
})
