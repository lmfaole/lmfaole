// Which button spins when a form is sent: the decision is `pendingButton`'s, and it must never pick the wrong one. Node has no DOM, so a button is a
// stand-in that answers `matches` for the two selectors the function asks, and the form only answers `querySelector`. The listener itself
// (`listenForPendingForms`) needs a real document's submit events and is left to the browser.
import { strict as assert } from "node:assert"
import { after, test } from "node:test"

import { PENDING_STATUS, PENDING_SUBMIT, pendingButton } from "./pending-forms.ts"

const HIDDEN = "[aria-hidden='true'], [hidden], .sr-only"

class Button {
  readonly pending: boolean
  readonly hidden: boolean
  constructor(pending: boolean, hidden: boolean) {
    this.pending = pending
    this.hidden = hidden
  }
  matches(selector: string): boolean {
    return selector === PENDING_SUBMIT ? this.pending : selector === HIDDEN ? this.hidden : false
  }
}
Object.defineProperty(globalThis, "HTMLButtonElement", { value: Button, configurable: true })
after(() => {
  Reflect.deleteProperty(globalThis, "HTMLButtonElement")
})

const button = ({ pending = false, hidden = false } = {}): HTMLButtonElement => Object.setPrototypeOf(new Button(pending, hidden), Button.prototype)
/** Something that sent the form and is not a button (an `<input type="submit">`). */
const other = (hidden = false): HTMLElement => Object.setPrototypeOf({ matches: (selector: string) => selector === HIDDEN && hidden }, Object.prototype)
const form = (first: HTMLButtonElement | null): HTMLFormElement =>
  Object.setPrototypeOf({ querySelector: (selector: string) => (selector === PENDING_SUBMIT ? first : null) }, Object.prototype)

test("the pending button that sent the form is the one that waits", () => {
  const first = button({ pending: true })
  const pressed = button({ pending: true })
  assert.equal(pendingButton(form(first), pressed), pressed)
})

test("sent with Enter or requestSubmit, or by a hidden default button, the form's first pending button waits", () => {
  const first = button({ pending: true })
  assert.equal(pendingButton(form(first), null), first)
  assert.equal(pendingButton(form(first), button({ hidden: true })), first)
  assert.equal(pendingButton(form(first), other(true)), first)
})

test("another visible button that sent the form («Hopp over») makes none wait", () => {
  const first = button({ pending: true })
  assert.equal(pendingButton(form(first), button()), null)
  assert.equal(pendingButton(form(first), other()), null)
})

test("a form without a pending button has none to show", () => {
  assert.equal(pendingButton(form(null), null), null)
})

test("the selectors are the ones PendingButton draws", () => {
  assert.equal(PENDING_SUBMIT, "button[type='submit'][data-pending-label]")
  assert.equal(PENDING_STATUS, "[data-pending-status]")
})
