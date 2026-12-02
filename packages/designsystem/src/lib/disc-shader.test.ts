// The disc's renderer needs a WebGL context, which node has not, and it imports its neighbours without the `.ts` ending, which only a bundler
// resolves; so it is read as text here. What is checked is that its halves agree: a uniform or an attribute the JavaScript asks for that the shader
// does not declare is a `null` location or -1, and WebGL draws on without it, silently.
import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

const source = readFileSync(join(import.meta.dirname, "disc-shader.ts"), "utf8")
const declared = new Set([...source.matchAll(/uniform\s+\w+\s+(\w+)\s*;/gu)].map((match) => match[1]))
const attributes = new Set([...source.matchAll(/attribute\s+\w+\s+(\w+)\s*;/gu)].map((match) => match[1]))

test("every uniform the renderer sets is declared in a shader", () => {
  const list = /const \[[^\]]+\] = \[([^\]]+)\]\.map\(at\)/u.exec(source)?.[1]
  assert.ok(list !== undefined, "the uniforms are looked up in one list")
  const asked = [...list.matchAll(/"(\w+)"/gu)].map((match) => match[1])
  assert.deepEqual(asked, ["mvp", "model", "rot", "turn", "light", "trait", "cam", "cover"])
  for (const name of asked) assert.ok(declared.has(name), `${name} is set but not declared`)
})

test("every attribute bound is declared in the vertex shader, and the four fill the nine floats of a vertex", () => {
  const bound = [...source.matchAll(/\["(\w)", (\d), (\d)\]/gu)].map(([, name, size, offset]) => ({ name, size: Number(size), offset: Number(offset) }))
  assert.deepEqual(
    bound.map(({ name }) => name),
    ["p", "n", "t", "k"],
  )
  for (const { name } of bound) assert.ok(attributes.has(name), `${name} is bound but not declared`)
  // Each starts where the one before ends, and the last ends at the stride of `discMesh`'s vertices.
  for (const [index, { offset }] of bound.entries()) assert.equal(offset, index === 0 ? 0 : (bound[index - 1]?.offset ?? 0) + (bound[index - 1]?.size ?? 0))
  const last = bound.at(-1)
  assert.equal((last?.offset ?? 0) + (last?.size ?? 0), 9)
  assert.match(source, /const stride = 9 \* 4/u)
})

test("the fragment shader tells the face, the edge and the hole apart by the vertex's kind", () => {
  assert.match(source, /if\(vK>1\.5\)/u)
  assert.match(source, /if\(vK>\.5\)/u)
})
