import { afterEach, expect } from "vitest"
import { page } from "vitest/browser"

// What moves of itself (the particles of the weather) stands still, so the picture is the same every time.
document.documentElement.dataset.still = ""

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
  const box = root.getBoundingClientRect()
  if (box.width < 1 || box.height < 1 || (root instanceof HTMLElement && root.innerText.trim() === "" && root.querySelector("svg, img, canvas") === null))
    return
  // A story with WebGL draws after its picture has loaded: wait until every canvas in it has been drawn and shown (the stage fades in, the disc takes over from its CSS version), so the picture is not taken
  // before, and a little after, for the fade. A canvas that never comes (WebGL missing on the machine) is not waited for beyond four seconds: its CSS version is what is pictured then.
  if (root.querySelector("canvas") !== null) {
    const shown = () =>
      [...root.querySelectorAll("canvas")].every((canvas) => getComputedStyle(canvas).display !== "none" && getComputedStyle(canvas).opacity !== "0")
    const until = performance.now() + 4000
    while (!shown() && performance.now() < until) await new Promise((resolve) => setTimeout(resolve, 100))
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  // A mark's gesture (brand motion: `AppMark reveal`, `loading`, the drawn check) is pictured where it ends: it plays once, within two seconds.
  const gestures = document.getAnimations().filter((animation) => animation instanceof CSSAnimation && animation.animationName.startsWith("brand-"))
  await Promise.race([Promise.all(gestures.map((animation) => animation.finished.catch(() => undefined))), new Promise((resolve) => setTimeout(resolve, 3000))])
  await expect(page.elementLocator(root)).toMatchScreenshot()
})
