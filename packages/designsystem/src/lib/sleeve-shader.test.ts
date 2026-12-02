// The sleeve's renderer needs a WebGL context, which node has not; its geometry does not, and the face is where the plain picture stands until WebGL takes over,
// so a face that is off shows as the picture jumping.
import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { GAME_CASES, SLEEVE_ASPECT, SLEEVE_SHAPES, heldRim, sleeveFace, sleeveRatio } from "./sleeve-shader.ts"

const KINDS = ["record", "dvd", "cd", ...GAME_CASES] as const

const close = (actual: number, expected: number, message: string, within = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= within, `${message}: ${actual} is not ${expected}`)

test("every kind has a shape, and the scene is as wide as the case and what comes out of it", () => {
  assert.deepEqual(Object.keys(SLEEVE_SHAPES).toSorted(), [...KINDS].toSorted())
  for (const kind of KINDS) close(SLEEVE_SHAPES[kind].aspect, SLEEVE_SHAPES[kind].width + SLEEVE_SHAPES[kind].reach, kind)
  assert.equal(SLEEVE_ASPECT, 1.46)
})

test("the face lies inside the drawing, left of its middle, since what the case holds comes out to the right", () => {
  for (const kind of KINDS) {
    const face = sleeveFace(kind)
    assert.ok(face.left > 0 && face.top > 0, kind)
    assert.ok(face.left + face.width < 1 && face.top + face.height < 1, kind)
    assert.ok(face.left + face.width / 2 < 0.5, kind)
  }
})

test("a face with the same margin above and below is centred top to bottom", () => {
  for (const kind of KINDS) {
    const [, top, , bottom] = SLEEVE_SHAPES[kind].inset
    if (top === bottom) close(sleeveFace(kind).top, (1 - sleeveFace(kind).height) / 2, kind)
  }
})

test("the face has the shape of its picture: a record's and a jewel case's square, a DVD's and a game card's 2:3", () => {
  const shape = (kind: (typeof KINDS)[number]) => (sleeveFace(kind).width * SLEEVE_SHAPES[kind].aspect) / sleeveFace(kind).height
  for (const kind of ["record", "cd", "psx"] as const) {
    assert.equal(sleeveRatio(kind), "square", kind)
    close(shape(kind), 1, kind)
  }
  for (const kind of ["dvd", "genesis"] as const) {
    assert.equal(sleeveRatio(kind), "poster", kind)
    close(shape(kind), 2 / 3, kind)
  }
  // The game card's sleeve margin is a rounded 0.0135, so its picture is 2:3 to within a few thousandths.
  close(shape("cartridge"), 2 / 3, "cartridge", 0.002)
})

test("a disc's rim is a ring of quads, a cartridge's its four sides, each corner at either face", () => {
  const ring = heldRim(null, 0.1, 8)
  assert.equal(ring.length, 8 * 2 * 3 * 6)
  for (let at = 0; at < ring.length; at += 6) {
    const [x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0] = ring.subarray(at, at + 6)
    close(Math.hypot(x, y), 1, "on the unit circle", 1e-6)
    close(Math.abs(z), 0.05, "half the thickness out", 1e-6)
    // The normal of a ring points straight out from its centre.
    close(nx, x, "normal", 1e-6)
    close(ny, y, "normal", 1e-6)
    assert.equal(nz, 0)
  }
  assert.equal(heldRim(null, 0.1).length, 64 * 36, "64 segments unless asked")
  const box = heldRim([0.7, 1], 0.2)
  assert.equal(box.length, 4 * 2 * 3 * 6)
  for (let at = 0; at < box.length; at += 6) {
    const [x = 0, y = 0, z = 0] = box.subarray(at, at + 3)
    assert.ok(Math.abs(Math.abs(x) - 0.7) < 1e-6 && Math.abs(Math.abs(y) - 1) < 1e-6, "a corner of the cartridge")
    close(Math.abs(z), 0.1, "half the thickness out", 1e-6)
  }
})

test("every uniform the renderer looks up is declared in a shader of the file", () => {
  const source = readFileSync(join(import.meta.dirname, "sleeve-shader.ts"), "utf8")
  const declared = new Set([...source.matchAll(/uniform\s+\w+\s+(\w+)\s*;/gu)].map((match) => match[1]))
  const asked = new Set([...source.matchAll(/\bat\(\w+, "(\w+)"\)/gu)].map((match) => match[1]))
  assert.ok(asked.size > 10)
  for (const name of asked) assert.ok(declared.has(name), `${name} is looked up but not declared`)
})
