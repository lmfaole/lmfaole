// The User-Agents are what MusicBrainz and Nominatim ask for: the app's name and a way to reach whoever runs it. A source that blocks an
// anonymous or a library's agent would otherwise answer 403 to every page.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { MEDIER_AGENT, STARTSIDE_AGENT } from "./source.ts"

test("each app's User-Agent names the app and where to find who runs it", () => {
  assert.match(MEDIER_AGENT, /^lmfaole-medier \(https:\/\/github\.com\/lmfaole\/lmfaole\)$/)
  assert.match(STARTSIDE_AGENT, /^startside github\.com\/lmfaole\/lmfaole$/)
  assert.notEqual(MEDIER_AGENT, STARTSIDE_AGENT)
})
