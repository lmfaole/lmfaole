// Marking something seen in the browser: it reads the `seen` cookie among the others and writes it back with the new entry. Node has no DOM, so
// `document` is a stand-in whose `cookie` is a plain string (a real one appends on write; the value written is what is checked).
import { strict as assert } from "node:assert"
import { afterEach, test } from "node:test"

import { addSeen, seenCookieString } from "./onboarding.ts"
import { markSeen } from "./onboarding-client.ts"

const page = { cookie: "" }
const withCookie = (cookie: string) => {
  page.cookie = cookie
  Object.defineProperty(globalThis, "document", { value: page, configurable: true })
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "document")
})

test("outside a browser it does nothing", () => {
  assert.doesNotThrow(() => markSeen("intro", 1, "/"))
})

test("the new entry is added to what the seen cookie held, under the app's path", () => {
  withCookie("theme=dark; seen=intro-transport@1; other=1")
  markSeen("install", 1, "/medier/")
  assert.equal(page.cookie, seenCookieString(addSeen("intro-transport@1", "install", 1), "/medier/"))
  assert.match(page.cookie, /^seen=intro-transport%401%2Cinstall%401; path=\/medier\//u)
})

test("a value it wrote before, URL-encoded, is read back and kept", () => {
  withCookie(seenCookieString("intro@1", "/").split(";")[0] ?? "")
  markSeen("install", 2, "/")
  assert.equal(page.cookie, seenCookieString("intro@1,install@2", "/"))
})

test("only the cookie named seen counts, not one whose name ends in it", () => {
  withCookie("unseen=intro@1")
  markSeen("install", 1, "/")
  assert.equal(page.cookie, seenCookieString("install@1", "/"))
})
