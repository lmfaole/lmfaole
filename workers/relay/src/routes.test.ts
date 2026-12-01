// The table of what the relay may ask, held to what the handler takes for granted: a key is a bare host (the handler asks `https://<host>/…`),
// every source says who asks it with that app's name, a POST is only where it is listed, and the headers passed on are never the relay's own key or
// the page's cookies. Each host's own behaviour is tested in src/worker.test.ts (README «Legge til en kilde»), which this holds to it too.
import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { ROUTES } from "./routes.ts"
import { MEDIER_AGENT, STARTSIDE_AGENT } from "./source.ts"

test("every host is a bare, lower-case host name: no scheme, port, path or user, so https://<host>/ is that host", () => {
  assert.ok(ROUTES.size > 0)
  for (const host of ROUTES.keys()) {
    assert.match(host, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, host)
    const url = new URL(`https://${host}/`)
    assert.equal(url.protocol, "https:")
    assert.equal(url.host, host)
  }
})

test("every source is asked with the name of the app it is for", () => {
  for (const [host, source] of ROUTES) {
    const agent = source.for === "startside" ? STARTSIDE_AGENT : MEDIER_AGENT
    assert.equal(source.agent, agent, host)
  }
})

test("a POST is only on a listed path without a leading slash, and a POST-only source lists one", () => {
  for (const [host, source] of ROUTES) {
    for (const [path, kind] of Object.entries(source.post ?? {})) {
      assert.ok(path !== "" && !path.startsWith("/"), `${host}: ${path}`)
      assert.ok(kind === "graphql" || kind === "form", `${host}: ${kind}`)
    }
    if (source.postOnly === true) assert.ok(Object.keys(source.post ?? {}).length > 0, host)
  }
})

test("no source is passed the relay's key, the page's cookies or what the relay sets itself", () => {
  for (const [host, source] of ROUTES) {
    const forwarded = (source.forward ?? []).map((name) => name.toLowerCase())
    for (const name of ["x-upstream-key", "cookie", "host", "user-agent"]) assert.ok(!forwarded.includes(name), `${host}: ${name}`)
  }
})

test("every host has its test in src/worker.test.ts", () => {
  const tests = readFileSync(new URL("worker.test.ts", import.meta.url), "utf8")
  for (const host of ROUTES.keys()) assert.ok(tests.includes(`/${host}/`), host)
})
