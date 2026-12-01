// `rowsWritten` reads what D1 answered for a batch, and a sync's log says how many rows a run changed with it: it counts what D1 reports and
// never throws on an answer without a count, since a log line must not fail the run.
import assert from "node:assert/strict"
import { test } from "node:test"

import { type Database, rowsWritten } from "./d1.ts"
import { migratedSqlite, sqliteD1 } from "./testing.ts"

test("the rows a batch wrote are the sum of every statement's", () => {
  assert.equal(rowsWritten([]), 0)
  assert.equal(rowsWritten([{ meta: { rows_written: 2 } }, { meta: { rows_written: 0 } }, { meta: { rows_written: 3 } }]), 5)
})

test("an answer without a count, or with one that is not a number, counts for nothing", () => {
  assert.equal(rowsWritten([null, undefined, {}, { meta: {} }, { meta: { rows_written: "4" } }, { meta: { rows_written: 1 } }]), 1)
})

test("what the stand-in's batch answers is counted as D1's would be", async () => {
  const sqlite = migratedSqlite(new URL("file:///nowhere/"), false)
  sqlite.exec("CREATE TABLE t (n INTEGER PRIMARY KEY)")
  const db: Database = sqliteD1(sqlite)
  const insert = db.prepare("INSERT INTO t VALUES (?)")
  assert.equal(rowsWritten(await db.batch([insert.bind(1), insert.bind(2), db.prepare("SELECT n FROM t"), db.prepare("DELETE FROM t")])), 4)
})
