// The podcast player's hook, rendered on the server: it must give the empty player there, so the first render in the browser matches it. React's
// server renderer runs the hook without a DOM.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { createElement } from "react"
import { renderToString } from "react-dom/server"

import { INITIAL_PLAYER_STATE, type PlayerState } from "./podcast-player.ts"
import { usePlayer } from "./use-player.ts"

test("on the server the hook gives the empty player", () => {
  let seen: PlayerState | undefined
  function Probe() {
    seen = usePlayer()
    return null
  }
  renderToString(createElement(Probe))
  assert.deepEqual(seen, INITIAL_PLAYER_STATE)
})
