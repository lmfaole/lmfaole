// Entur's Journey Planner asked and read, with the captured answer for Grünerløkka (lib/mock-data/entur.json) and answers made for the edges: a
// stop or a trip Entur has not, GraphQL's errors, and the trip's last stop, which is arrived at rather than left.
import assert from "node:assert/strict"
import { afterEach, test } from "node:test"

import { fakeFetch } from "@lmfaole/worker/testing"

import entur from "./mock-data/entur.json" with { type: "json" }
import { getStop, getStops, getTrip } from "./entur.ts"

for (const name of ["MOCK_DATA", "UPSTREAM_KEY", "UPSTREAM_URL"]) delete process.env[name]
const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})
const answering = (answer: () => unknown) => {
  const fake = fakeFetch([[(call) => call.url === "https://api.entur.io/journey-planner/v3/graphql", answer]])
  globalThis.fetch = fake.fetch as typeof fetch
  return fake.calls
}
const call = (more: Record<string, unknown> = {}) => ({
  expectedDepartureTime: "2026-11-21T10:05:00+01:00",
  aimedDepartureTime: "2026-11-21T10:03:00+01:00",
  cancellation: false,
  realtime: true,
  quay: { publicCode: " B " },
  situations: [],
  destinationDisplay: { frontText: "Majorstuen" },
  serviceJourney: { id: "RUT:ServiceJourney:15-1", line: { publicCode: "15", transportMode: "tram" } },
  ...more,
})

test("the captured stops near Grünerløkka, nearest first, each with its departures, named by Entur's client name", async () => {
  const calls = answering(() => ({ data: entur.nearest.grunerlokka }))
  const stops = await getStops(entur.spots.grunerlokka, 400)
  assert.equal(stops.length, 8)
  assert.deepEqual(stops[0] && { id: stops[0].id, name: stops[0].name, at: stops[0].at, departures: stops[0].departures.length }, {
    id: "NSR:StopPlace:58258",
    name: "Olaf Ryes plass",
    at: { lat: 59.922938, lon: 10.759215 },
    departures: 20,
  })
  const first = stops[0]?.departures[0]
  assert.deepEqual(first, {
    time: "2026-11-20T20:05:49+01:00",
    aimed: "2026-11-20T20:02:00+01:00",
    cancelled: false,
    quay: null,
    notice: null,
    line: "15",
    destination: "Majorstuen",
    mode: "tram",
    realtime: true,
    stop: "Olaf Ryes plass",
    distance: stops[0]?.distance,
    journey: null,
  })
  assert.equal(calls[0]?.headers["ET-Client-Name"], "lmfaole-startside")
  assert.match(calls[0]?.body?.query ?? "", /nearest\(latitude:59\.9226,longitude:10\.7586,maximumDistance:400,/)
})

test("a place that is not a stop, or a stop with nothing leaving, is left out; one without a position has none", async () => {
  answering(() => ({
    data: {
      nearest: {
        edges: [
          { node: { distance: 10, place: {} } },
          { node: { distance: 20, place: { id: "NSR:StopPlace:1", name: "Tom", estimatedCalls: [] } } },
          { node: { distance: 30, place: { id: "NSR:StopPlace:2", name: "Uten sted", latitude: null, estimatedCalls: [call()] } } },
        ],
      },
    },
  }))
  const stops = await getStops({ lat: 59.9, lon: 10.7 }, 500)
  assert.deepEqual(
    stops.map((stop) => [stop.id, stop.at, stop.departures[0]?.quay, stop.departures[0]?.journey, stop.departures[0]?.distance]),
    [["NSR:StopPlace:2", null, "B", "RUT:ServiceJourney:15-1", 30]],
  )
})

test("a departure without a line, a destination or a quay has empty ones, and a cancellation and notice are kept", async () => {
  answering(() => ({
    data: {
      stopPlace: {
        id: "NSR:StopPlace:3",
        name: "Jernbanetorget",
        latitude: 59.91,
        longitude: 10.75,
        estimatedCalls: [
          call({
            cancellation: true,
            quay: null,
            destinationDisplay: null,
            situations: [{ summary: [{ value: "Innstilt", language: "no" }] }],
            serviceJourney: { line: { publicCode: null, transportMode: "bus" } },
          }),
        ],
      },
    },
  }))
  const stop = await getStop("NSR:StopPlace:3")
  assert.deepEqual(stop && { distance: stop.distance, at: stop.at }, { distance: 0, at: { lat: 59.91, lon: 10.75 } })
  assert.deepEqual(stop?.departures[0] && [stop.departures[0].cancelled, stop.departures[0].quay, stop.departures[0].line, stop.departures[0].destination], [
    true,
    null,
    "",
    "",
  ])
  assert.equal(stop?.departures[0]?.notice, "Innstilt")
  assert.equal(stop?.departures[0]?.journey, null)
})

test("a stop Entur has not is null; GraphQL's error, or an answer with no data, is an error; so is a status that is not ok", async () => {
  answering(() => ({ data: { stopPlace: null } }))
  assert.equal(await getStop("NSR:StopPlace:404"), null)
  answering(() => ({ errors: [{ message: "Invalid id" }] }))
  await assert.rejects(getStop("NSR:StopPlace:x"), /Invalid id/)
  answering(() => ({}))
  await assert.rejects(getStop("NSR:StopPlace:x"), /Entur svarte uten data/)
  answering(() => new Response("", { status: 503 }))
  await assert.rejects(getStops({ lat: 59.9, lon: 10.7 }, 500), /Entur svarte 503/)
})

test("a trip's stops in order: left at, except the last, which is arrived at; a call without a stop is skipped", async () => {
  const tripCall = (id: string | null, minute: number) => ({
    expectedDepartureTime: `2026-11-21T10:${minute}:30+01:00`,
    aimedDepartureTime: `2026-11-21T10:${minute}:00+01:00`,
    expectedArrivalTime: `2026-11-21T10:${minute - 1}:30+01:00`,
    aimedArrivalTime: `2026-11-21T10:${minute - 1}:00+01:00`,
    cancellation: minute === 20,
    quay: { stopPlace: id === null ? null : { id, name: `Stopp ${id}` } },
  })
  answering(() => ({ data: { serviceJourney: { estimatedCalls: [tripCall("A", 10), tripCall(null, 15), tripCall("B", 20), tripCall("C", 30)] } } }))
  assert.deepEqual(await getTrip("RUT:ServiceJourney:15-1"), [
    { id: "A", name: "Stopp A", expected: "2026-11-21T10:10:30+01:00", aimed: "2026-11-21T10:10:00+01:00", cancelled: false },
    { id: "B", name: "Stopp B", expected: "2026-11-21T10:20:30+01:00", aimed: "2026-11-21T10:20:00+01:00", cancelled: true },
    { id: "C", name: "Stopp C", expected: "2026-11-21T10:29:30+01:00", aimed: "2026-11-21T10:29:00+01:00", cancelled: false },
  ])
})

test("a trip id that is not one is never asked for, and a trip Entur has not, or with no calls, is null", async () => {
  const calls = answering(() => ({ data: { serviceJourney: null } }))
  assert.equal(await getTrip('x"){ hack }'), null)
  assert.equal(calls.length, 0)
  assert.equal(await getTrip("RUT:ServiceJourney:1"), null)
  answering(() => ({ data: { serviceJourney: { estimatedCalls: [] } } }))
  assert.equal(await getTrip("RUT:ServiceJourney:1"), null)
  answering(() => ({ data: { serviceJourney: { estimatedCalls: null } } }))
  assert.equal(await getTrip("RUT:ServiceJourney:1"), null)
})
