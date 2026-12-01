// The shape language of pictures: a kind decides a frame, and the decisions a reader relies on (a person is round, a game changes with where it stands) are pinned.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { CORNERS, FRAMES } from "./picture-frames.ts"
import { CONTEXT_SIZES, PICTURE_KINDS, shapeOf, type PictureContext, type PictureKind } from "./picture-kinds.ts"

const KINDS = Object.keys(PICTURE_KINDS).filter((kind): kind is PictureKind => kind in PICTURE_KINDS)
const CONTEXTS: readonly PictureContext[] = ["row", "hero", "tile"]

test("a person and a band are round, a record's cover sharp, a song soft, a film and a show tall", () => {
  assert.deepEqual(PICTURE_KINDS.artist, { ratio: "square", corners: "round" })
  assert.deepEqual(PICTURE_KINDS.person, { ratio: "square", corners: "round" })
  assert.deepEqual(PICTURE_KINDS.album, { ratio: "square", corners: "sharp" })
  assert.deepEqual(PICTURE_KINDS.track, { ratio: "square", corners: "soft" })
  assert.equal(PICTURE_KINDS.film.ratio, "poster")
  assert.equal(PICTURE_KINDS.show.ratio, "poster")
})

test("a round frame is always square: a circle cannot be a poster", () => {
  for (const kind of KINDS)
    for (const context of CONTEXTS) {
      const shape = shapeOf(kind, context)
      if (shape.corners === "round") assert.equal(shape.ratio, "square", `${kind} ${context}`)
    }
})

test("a game is Steam's wide header in a row and a gallery, and its tall box on its own page", () => {
  assert.deepEqual(shapeOf("game", "row"), { ratio: "wide", corners: "normal" })
  assert.deepEqual(shapeOf("game", "tile"), { ratio: "wide", corners: "normal" })
  assert.deepEqual(shapeOf("game", "hero"), { ratio: "poster", corners: "sharp" })
})

test("every other kind has the same shape wherever it stands", () => {
  for (const kind of KINDS.filter((name) => name !== "game")) {
    for (const context of CONTEXTS) assert.deepEqual(shapeOf(kind, context), PICTURE_KINDS[kind], `${kind} ${context}`)
  }
})

test("every shape and context names a frame and corners that exist", () => {
  for (const context of CONTEXTS) {
    const size = CONTEXT_SIZES[context]
    for (const kind of KINDS) {
      const { ratio, corners } = shapeOf(kind, context)
      assert.ok(FRAMES[ratio][size].length > 0, `${kind} ${context}`)
      assert.ok(CORNERS[corners].length > 0, `${kind} ${context}`)
    }
  }
  assert.deepEqual(CONTEXT_SIZES, { row: "row", hero: "hero", tile: "fill" })
})
