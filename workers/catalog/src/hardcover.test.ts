import assert from "node:assert/strict"
import { test } from "node:test"
import { parseShelves, plan, ratingOf } from "./hardcover.ts"
import { fixture } from "./testing.ts"
import { isHardcoverRun } from "./worker.ts"

test("the shelves: a status per shelf, half-step ratings, the day of the latest read, and no ignored book", () => {
  const { shelved, count } = parseShelves(fixture("hardcover-shelves.json"))
  assert.equal(count, 5)
  assert.deepEqual(shelved, [
    { source: "hardcover:7", title: "Dune", year: 1965, status: "done", rating: 4.5, onDate: "2024-03-05" },
    { source: "hardcover:8", title: "Emma", year: null, status: "reading", rating: null, onDate: "2024-04-02" },
    { source: "hardcover:9", title: "Ulysses", year: 1922, status: "want", rating: null, onDate: null },
    { source: "hardcover:10", title: "Moby-Dick", year: 1851, status: "dropped", rating: 2, onDate: "2026-10-01" },
  ])
})

test("a rating is rounded to a half step from 0.5 to 5", () => {
  assert.deepEqual([4.25, 4.2, 0.2, 0, 5.5, null, "3"].map(ratingOf), [4.5, 4, null, null, 5, null, null])
})

test("an expired token is an error, not an empty shelf", () => {
  assert.throws(() => parseShelves({ errors: [{ message: "Unable to verify token" }] }), /Unable to verify token/)
  assert.throws(() => parseShelves({ data: { me: [] } }), /no me.user_books/)
})

test("a book shelved twice is planned once", () => {
  const book = { source: "hardcover:1", title: "A", year: null, status: "done" as const, rating: null, onDate: "2024-01-01" }
  assert.equal(plan([book, { ...book, rating: 3 }], []).length, 1)
})

test("Hardcover is asked in the 06:15 run only", () => {
  assert.equal(isHardcoverRun(new Date("2026-11-25T06:15:00Z")), true)
  assert.deepEqual(
    ["00:15", "12:15", "18:15"].map((t) => isHardcoverRun(new Date(`2026-11-25T${t}:00Z`))),
    [false, false, false],
  )
})
