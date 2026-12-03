import { afterEach, expect } from "vitest"
import { page } from "vitest/browser"

// What moves of itself (the particles of the weather) stands still, so the picture is the same every time.
document.documentElement.dataset.still = ""

/** A promise that settles after `ms` milliseconds. */
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

/** No size, or no text and no picture: what only a screen reader hears, a banner that is hidden while online. */
function nothingToSee(root: Element): boolean {
  const box = root.getBoundingClientRect()
  if (box.width < 1 || box.height < 1) return true
  return root instanceof HTMLElement && root.innerText.trim() === "" && root.querySelector("svg, img, canvas") === null
}

/** Waits until every canvas in the root is drawn and shown, at most four seconds, and half a second more for the fade. */
async function canvasesShown(root: Element): Promise<void> {
  const shown = () =>
    [...root.querySelectorAll("canvas")].every((canvas) => getComputedStyle(canvas).display !== "none" && getComputedStyle(canvas).opacity !== "0")
  const until = performance.now() + 4000
  while (!shown() && performance.now() < until) await wait(100)
  await wait(500)
}

/**
 * The visual project (`npm run test:visual`): after each story has rendered and passed its own test, a picture of it is compared with the
 * one kept in `__screenshots__` next to the story file. The pictures are drawn in CI's Linux (`.github/workflows/designsystem-visual.yml` at the repository's root), or in the
 * same Playwright image on a laptop (`npm run test:visual:docker`): a font on a Mac itself draws a few pixels differently, so a picture
 * from `npm run test:visual` there would always differ.
 */
afterEach(async () => {
  // Under Vitest a story renders into a plain <div> of the body, beside Storybook's own wrappers (`.sb-wrapper`).
  const root = document.querySelector("body > div:not(.sb-wrapper)")
  if (root === null || root.childElementCount === 0) return
  // A story with nothing to see (what only a screen reader hears, a banner that is hidden while online) has no picture to keep.
  if (nothingToSee(root)) return
  // A story with WebGL draws after its picture has loaded: wait until every canvas in it has been drawn and shown (the stage fades in, the disc takes over from its CSS version), so the picture is not taken
  // before, and a little after, for the fade. A canvas that never comes (WebGL missing on the machine) is not waited for beyond four seconds: its CSS version is what is pictured then.
  if (root.querySelector("canvas") !== null) await canvasesShown(root)
  // A mark's gesture (brand motion: `AppMark reveal`, `loading`, the drawn check) is pictured where it ends: it plays once, within two seconds.
  const gestures = document.getAnimations().filter((animation) => animation instanceof CSSAnimation && animation.animationName.startsWith("brand-"))
  await Promise.race([Promise.all(gestures.map((animation) => animation.finished.catch(() => {}))), wait(3000)])
  await expect(page.elementLocator(root)).toMatchScreenshot()
})
