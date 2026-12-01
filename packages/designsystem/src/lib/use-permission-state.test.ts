// The permission hook, rendered on the server: it says `checking` there and in the first render in the browser, so the two match; what the browser
// answers comes in an effect, which a server render does not run. React's server renderer runs the hook without a DOM; the effect's own answers
// (the Permissions API, `Notification.permission`) need a browser and are left to it.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { createElement } from "react"
import { renderToString } from "react-dom/server"

import type { PermissionCardState } from "../components/permission-card/permission-card.tsx"
import { usePermissionState, type PermissionKind } from "./use-permission-state.ts"

test("on the server every kind is still being checked", () => {
  for (const kind of ["geolocation", "notifications"] satisfies PermissionKind[]) {
    let seen: PermissionCardState | undefined
    function Probe() {
      seen = usePermissionState(kind)
      return null
    }
    renderToString(createElement(Probe))
    assert.equal(seen, "checking", kind)
  }
})
