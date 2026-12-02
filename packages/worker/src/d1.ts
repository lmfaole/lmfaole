/** As much of D1's binding as the Workers use, so the tests can stand in for it (`sqliteD1` in `testing.ts`). The apps read through the narrower
 *  `@lmfaole/web/d1`; a `Database` here is one there too. Pure. */

import { at } from "./json.ts"

/** A row as D1 gives it: its columns are read with `@lmfaole/worker/json` (`text`, `count`), never asserted to a type. */
export type Row = Readonly<Record<string, unknown>>

export interface Statement {
  bind(...values: readonly unknown[]): Statement
  first(): Promise<Row | null>
  all(): Promise<{ readonly results: readonly Row[] }>
  run(): Promise<unknown>
}

export interface Database {
  prepare(sql: string): Statement
  batch(statements: readonly Statement[]): Promise<readonly unknown[]>
}

/** The rows a batch wrote, as D1 reports them (`meta.rows_written`, which counts index writes too; the stand-in counts changed rows). */
export function rowsWritten(results: readonly unknown[]): number {
  let sum = 0
  for (const result of results) {
    const written = at(result, "meta", "rows_written")
    if (typeof written === "number") sum += written
  }
  return sum
}
