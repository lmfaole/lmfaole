// The Hardcover sync against the real `library` migrations: how the shelves are paged and asked for, what a failed answer is, and what a run writes.
// Reading the shelves and planning the changes is hardcover.test.ts.
import assert from "node:assert/strict"
import { test } from "node:test"

import { shelves, syncHardcover } from "./hardcover-sync.ts"
import { database, fakeFetch, fixture } from "./testing.ts"

const shelvesFetch = () =>
  fakeFetch([[(c) => c.url === "https://api.hardcover.app/v1/graphql" && c.headers.authorization === "Bearer secret", () => fixture("hardcover-shelves.json")]])

test("Hardcover wins over the log, a started book leaves the want list, and a second run writes nothing", async () => {
  const { db, sqlite } = database("library")
  sqlite.exec(`INSERT INTO books (list, id, title, year, status, on_date, rating, format, source) VALUES
    ('log', 1, 'Dune (hand-written title)', 1965, 'reading', '2024-02-01', NULL, 'paperback', 'hardcover:7'),
    ('log', 2, 'Not on Hardcover', NULL, 'done', '2020-01-01', 3, NULL, 'applebooks:1'),
    ('collection', 1, 'Emma', NULL, 'want', NULL, NULL, NULL, 'hardcover:8'),
    ('collection', 2, 'Ulysses', 1922, 'want', NULL, 3, NULL, 'hardcover:9'),
    ('collection', 3, 'Owned', NULL, 'owned', NULL, NULL, NULL, NULL)`)
  const logs: string[] = []
  const { fetch, calls } = shelvesFetch()
  await syncHardcover(db, { token: "Bearer secret", fetch, log: (m) => logs.push(m) })

  assert.deepEqual(
    sqlite
      .prepare("SELECT list, id, title, year, status, on_date, rating, format, source FROM books ORDER BY list, id")
      .all()
      .map((r) => Object.values(r)),
    [
      ["collection", 2, "Ulysses", 1922, "want", null, null, null, "hardcover:9"],
      ["collection", 3, "Owned", null, "owned", null, null, null, null],
      ["log", 1, "Dune (hand-written title)", 1965, "done", "2024-03-05", 4.5, "paperback", "hardcover:7"],
      ["log", 2, "Not on Hardcover", null, "done", "2020-01-01", 3, null, "applebooks:1"],
      ["log", 3, "Emma", null, "reading", "2024-04-02", null, null, "hardcover:8"],
      ["log", 4, "Moby-Dick", 1851, "dropped", "2026-10-01", 2, null, "hardcover:10"],
    ],
  )
  assert.deepEqual(calls[0]?.body?.variables, { limit: 500, offset: 0 })
  assert.equal(logs[0], "hardcover: 4 shelved, 2 added, 2 changed, 1 left the want list, 5 rows")

  logs.length = 0
  await syncHardcover(db, { token: "secret", fetch, log: (m) => logs.push(m) })
  assert.equal(logs[0], "hardcover: 4 shelved, 0 added, 0 changed, 0 left the want list, 0 rows")
})

/** Hardcover's shelves as the fixture has them, a page at a time by the query's limit and offset. */
const paged = () => {
  const books = (fixture("hardcover-shelves.json") as { data: { me: [{ user_books: unknown[] }] } }).data.me[0].user_books
  return fakeFetch([
    [
      (c) => c.url === "https://api.hardcover.app/v1/graphql",
      (c) => {
        const { limit, offset } = (c.body?.variables ?? {}) as { limit: number; offset: number }
        return { data: { me: [{ user_books: books.slice(offset, offset + limit) }] } }
      },
    ],
  ])
}

test("the shelves are asked a page at a time until one is not full, with the token and the catalog's name", async () => {
  const { fetch, calls } = paged()
  const { shelved, whole } = await shelves({ token: " secret ", fetch, log: () => {}, pageSize: 2 })
  assert.equal(whole, true)
  assert.equal(shelved.length, 4)
  assert.deepEqual(
    calls.map((c) => c.body?.variables),
    [
      { limit: 2, offset: 0 },
      { limit: 2, offset: 2 },
      { limit: 2, offset: 4 },
    ],
  )
  assert.ok(calls.every((c) => c.headers.authorization === "Bearer secret" && c.headers["user-agent"]?.startsWith("lmfaole-catalog")))
})

test("shelves past the last page asked for are not all, and the sync says so", async () => {
  const { fetch } = paged()
  const { shelved, whole } = await shelves({ token: "secret", fetch, log: () => {}, pageSize: 2, maxPages: 1 })
  assert.equal(whole, false)
  assert.deepEqual(
    shelved.map((s) => s.source),
    ["hardcover:7", "hardcover:8"],
  )
  const { db } = database("library")
  const logs: string[] = []
  await syncHardcover(db, { token: "secret", fetch, log: (m) => logs.push(m), pageSize: 2, maxPages: 1 })
  assert.match(logs[0] ?? "", /^hardcover: 2 shelved \(not all\), 2 added, /)
})

test("an answer that is not 200 fails the run with its status, and nothing is written", async () => {
  const { db, sqlite } = database("library")
  const { fetch } = fakeFetch([[() => true, () => new Response("Unauthorized", { status: 401 })]])
  await assert.rejects(syncHardcover(db, { token: "old", fetch, log: () => {} }), /hardcover: answered 401 Unauthorized/)
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM books").get()?.n, 0)
})
