// What moves the page's light is all browser (the pointer, the phone's tilt, a frame loop on the root's style), and node has none of it; what can be
// pinned is that the questions a server render asks of it have the answer that draws nothing. The light's own arithmetic is `light.ts`'s and tested there.
import { strict as assert } from "node:assert"
import { test } from "node:test"
import { acquireLightInput, aimLight, requestTilt, tiltIsAskable, tiltSupport } from "./light-input.ts"

test("on the server there is no tilt to offer and no button to ask for it", () => {
  assert.equal(tiltSupport(), "none")
  assert.equal(tiltIsAskable(), false)
})

test("the rest is for a browser: starting, aiming and asking are functions to call from one", () => {
  for (const call of [acquireLightInput, aimLight, requestTilt]) assert.equal(typeof call, "function")
})
