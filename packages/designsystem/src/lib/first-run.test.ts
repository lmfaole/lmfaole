// The questions of a first-run step: what counts as a question decides when `FirstRunEnhancer` warns. Node has no DOM, so the three control classes
// are stand-ins with only `name` and `type`, and the step only answers `querySelectorAll`.
import { strict as assert } from "node:assert"
import { after, test } from "node:test"

import { stepQuestions } from "./first-run.ts"

class Control {
  readonly name: string
  readonly type: string
  constructor(name: string, type: string) {
    this.name = name
    this.type = type
  }
}
class Input extends Control {}
class Select extends Control {}
class TextArea extends Control {}

for (const [name, value] of [
  ["HTMLInputElement", Input],
  ["HTMLSelectElement", Select],
  ["HTMLTextAreaElement", TextArea],
] as const)
  Object.defineProperty(globalThis, name, { value, configurable: true })
after(() => {
  for (const name of ["HTMLInputElement", "HTMLSelectElement", "HTMLTextAreaElement"]) Reflect.deleteProperty(globalThis, name)
})

const step = (...controls: object[]): Element => Object.setPrototypeOf({ querySelectorAll: () => controls }, Object.prototype)

test("a radio group or a list of checkboxes is one question, in the order it is met", () => {
  assert.deepEqual(
    stepQuestions(step(new Input("theme", "radio"), new Input("theme", "radio"), new Input("apps", "checkbox"), new Input("apps", "checkbox"))),
    ["theme", "apps"],
  )
})

test("a select and a text area are questions too", () => {
  assert.deepEqual(stepQuestions(step(new Select("city", "select-one"), new TextArea("note", "textarea"))), ["city", "note"])
})

test("hidden fields, buttons and nameless controls ask nothing", () => {
  const none = ["hidden", "submit", "button", "reset", "image"].map((type) => new Input(type, type))
  assert.deepEqual(stepQuestions(step(...none, new Input("", "text"))), [])
})

test("what is not one of the three controls is not a question", () => {
  assert.deepEqual(stepQuestions(step(new Control("odd", "text"), new Input("name", "text"))), ["name"])
})
