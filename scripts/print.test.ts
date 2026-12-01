// A script's output (print.ts): its lines, each ended, on standard output.
import assert from "node:assert/strict"
import { test } from "node:test"

import { print } from "./print.ts"

test("each line is written once and ended, in one write", (t) => {
  const write = t.mock.method(process.stdout, "write", () => true)
  print("a", "b")
  print()
  write.mock.restore()
  assert.deepEqual(
    write.mock.calls.map((call) => call.arguments[0]),
    ["a\nb\n", "\n"],
  )
})
