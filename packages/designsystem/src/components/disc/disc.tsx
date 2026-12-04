"use client"

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react"

import { createDiscRenderer, type DiscRenderer } from "../../lib/disc-shader"
import { effectsEnabled } from "../../lib/effects"
import { acquireGlSlot } from "../../lib/gl-budget"
import { loadCorsImage } from "../../lib/cors-image"
import { FULL, measure, nextQuality, START, type Meter, type Quality } from "../../lib/gl-quality"
import { coverTraits, NEUTRAL_TRAITS } from "../../lib/palette"
import { lightStore } from "../../lib/light"
import { acquireLightInput } from "../../lib/light-input"
import { attachSpin } from "../../lib/spin"
import { DRAWN, FRAMES, LIT_SIZES, type Size } from "../../lib/picture-frames"
import { fallbackOf, srcSetOf, type PictureSource } from "../../lib/picture-sources"
import { cn } from "../../lib/utils"

/** What the cover is like (its hue, how vivid and how light), from a small copy of it: it shapes the reflections, so no two covers shine alike. Neutral where the copy may not be read. */
function traitsOf(image: HTMLImageElement) {
  try {
    const small = document.createElement("canvas")
    small.width = 16
    small.height = 16
    const context = small.getContext("2d", { willReadFrequently: true })
    if (context === null) return NEUTRAL_TRAITS
    context.drawImage(image, 0, 0, 16, 16)
    return coverTraits(context.getImageData(0, 0, 16, 16).data, 16)
  } catch {
    return NEUTRAL_TRAITS
  }
}

/** How long one turn takes, in milliseconds: the same as `--motion-duration-disc`. */
const TURN_MS = 12_000

/** What the drawing of a disc needs from its component: the canvas, the frame a hand turns and the screen watches, the cover, whether it is paused, and where to say it is lit. */
interface DiscRun {
  target: HTMLCanvasElement
  frame: HTMLElement | null
  shown: string
  paused: { readonly current: boolean }
  setLit: (lit: boolean) => void
}

/**
 * The disc drawn in WebGL, frame by frame: made once the cover is there, and again when the browser gives a lost context back; it draws
 * while it is on screen and the page is shown, and asks a machine that cannot keep up for less.
 */
class DiscLoop {
  readonly run: DiscRun
  // A hand can turn it over: dragged, it spins round, coasts and settles face on again; a drag is not a click, so it does not stop the record too.
  readonly spin: ReturnType<typeof attachSpin>
  renderer: DiscRenderer | null = null
  loaded: { image: HTMLImageElement; traits: ReturnType<typeof traitsOf> } | null = null
  raf = 0
  last = 0
  turn = 0
  frames = 0
  onScreen = true
  cancelled = false
  quality: Quality = FULL
  meter: Meter = START

  constructor(run: DiscRun) {
    this.run = run
    this.spin = attachSpin(run.frame ?? run.target, this.start)
  }

  stop = () => {
    if (this.raf !== 0) cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  start = () => {
    if (this.raf === 0 && this.renderer !== null && this.onScreen && !document.hidden) {
      this.last = 0
      this.raf = requestAnimationFrame(this.loop)
    }
  }

  /** Moves the clock on: how far it turned since the last frame, and how fast the machine keeps up (`lib/gl-quality.ts`). */
  advance(now: number) {
    const elapsed = this.last === 0 ? 0 : Math.min(now - this.last, 100)
    // A machine that cannot keep up is asked for less: fewer pixels, then every other frame (`lib/gl-quality.ts`).
    const timed = measure(this.meter, this.last === 0 ? 0 : (now - this.last) / this.quality.every)
    this.meter = timed.meter
    if (timed.average !== null) this.quality = nextQuality(this.quality, timed.average)
    this.last = now
    // `data-still` on the page (the visual test's): it stands face on, so its picture is the same every time.
    if (!this.run.paused.current && document.documentElement.dataset.still === undefined) this.turn += (elapsed / TURN_MS) * Math.PI * 2
    this.frames += 1
  }

  loop = (now: number) => {
    this.raf = 0
    const renderer = this.renderer
    if (renderer === null) return
    this.advance(now)
    this.spin.step(now)
    if (this.frames % this.quality.every === 0) {
      const { target } = this.run
      renderer.resize(Math.max(1, Math.round(target.clientWidth * Math.min(window.devicePixelRatio || 1, this.quality.pixelRatio))))
      renderer.draw(this.turn, lightStore.current, this.spin.state())
    }
    if (this.onScreen && !document.hidden) this.raf = requestAnimationFrame(this.loop)
  }

  build = () => {
    if (this.loaded === null || this.cancelled) return
    this.renderer = createDiscRenderer(this.run.target, this.loaded.image, this.loaded.traits)
    if (this.renderer === null) return
    this.run.setLit(true)
    this.start()
  }

  visibility = () => (document.hidden ? this.stop() : this.start())

  lost = (event: Event) => {
    event.preventDefault()
    this.stop()
    this.renderer = null
    this.run.setLit(false)
  }

  /** Loads the cover, watches the screen, the page and the context; returns what undoes it all. */
  attach(): () => void {
    const { target, frame, shown } = this.run
    const stopLoading = loadCorsImage(shown, (image) => {
      this.loaded = { image, traits: traitsOf(image) }
      this.build()
    })
    const observer = new IntersectionObserver((entries) => {
      this.onScreen = entries.some((entry) => entry.isIntersecting)
      if (this.onScreen) this.start()
      else this.stop()
    })
    if (frame !== null) observer.observe(frame)
    document.addEventListener("visibilitychange", this.visibility)
    target.addEventListener("webglcontextlost", this.lost)
    target.addEventListener("webglcontextrestored", this.build)
    return () => {
      this.cancelled = true
      stopLoading()
      this.stop()
      observer.disconnect()
      this.spin.detach()
      document.removeEventListener("visibilitychange", this.visibility)
      target.removeEventListener("webglcontextlost", this.lost)
      target.removeEventListener("webglcontextrestored", this.build)
      this.renderer?.dispose()
    }
  }
}

/** A ref that holds the value of the last render, for a loop that runs outside React to read. */
function useLatest<T>(value: T): { readonly current: T } {
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])
  return latest
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

/** Whether the reader asks for less motion; `false` on the server and in the first render, so the two agree. */
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(REDUCED_MOTION)
      query.addEventListener("change", changed)
      return () => query.removeEventListener("change", changed)
    },
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  )
}

/**
 * A record playing now. It is drawn in WebGL (the cover turns, the light does not: reflections follow the page's one light, `lib/light.ts`), and until that is ready, or where WebGL
 * is not there, in CSS (the cover turns under two bands of light that follow the same light). A tap stops the turning and starts it again: the one loop here that runs for more
 * than five seconds can be paused (WCAG 2.2.2). Under `prefers-reduced-motion` it does not turn and there is nothing to press. Decorative: say «playing now» in words beside it.
 * At the size of a row (2.5rem) its target reaches 0.125rem past its edge all round (2.75rem, a thumb's), into the room the row keeps around its picture; the disc looks the same.
 */
export function Disc({
  src,
  sources,
  size = "row",
}: {
  /** The cover of what plays; none, and the disc is the muted ground alone. */
  src: string | null | undefined
  /** The same cover in the widths its source offers, so the browser takes the smallest that is sharp. */
  sources?: readonly PictureSource[]
  /** `row` (the default) in a row, at 2.5rem; `hero` and `feature` as the page's main picture, lit on its frame; `fill` as wide as its cell. */
  size?: Size
}) {
  const shown = src ?? (sources === undefined ? undefined : fallbackOf(sources, DRAWN.square[size])?.src)
  const [paused, setPaused] = useState(false)
  const reduced = useReducedMotion()
  const [lit, setLit] = useState(false)
  const frame = useRef<HTMLElement | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pausedNow = useLatest(paused)

  useEffect(() => acquireLightInput(), [])

  useEffect(() => {
    const target = canvas.current
    // Read here, not from state: the state is set in an effect of its own, after this one has run once.
    // Effects off (`data-effects="off"`): the CSS disc, and no context.
    if (reduced || shown === undefined || target === null || !effectsEnabled(target) || window.matchMedia(REDUCED_MOTION).matches) return
    const slot = acquireGlSlot()
    if (slot === null) return
    const detach = new DiscLoop({ target, frame: frame.current, shown, paused: pausedNow, setLit }).attach()
    return () => {
      detach()
      slot()
      setLit(false)
    }
  }, [shown, reduced, pausedNow])

  const body = <DiscBody shown={shown} set={srcSetOf(sources, DRAWN.square[size])} size={size} lit={lit} reduced={reduced} paused={paused} canvas={canvas} />
  const shape = cn("relative shrink-0 rounded-full", !lit && "bg-muted", FRAMES.square[size], LIT_SIZES.includes(size) && "lit-frame")
  const setFrame = (node: HTMLElement | null) => {
    frame.current = node
  }
  if (reduced) {
    return (
      <span ref={setFrame} aria-hidden="true" className={shape}>
        {body}
      </span>
    )
  }
  return (
    <button
      ref={setFrame}
      type="button"
      aria-label={paused ? "Start snurringen" : "Stopp snurringen"}
      onClick={() => setPaused((now) => !now)}
      className={cn(
        shape,
        size === "row" && "after:absolute after:-inset-0.5 after:rounded-full after:content-['']",
        "focus-visible:ring-ring cursor-pointer touch-pan-y p-0 active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
      )}
    >
      {body}
    </button>
  )
}

/** The disc itself: the cover turning in CSS with its sheen until WebGL is drawing, and the canvas WebGL draws on. */
function DiscBody({
  shown,
  set,
  size,
  lit,
  reduced,
  paused,
  canvas,
}: {
  shown: string | undefined
  set: ReturnType<typeof srcSetOf>
  size: Size
  lit: boolean
  reduced: boolean
  paused: boolean
  canvas: RefObject<HTMLCanvasElement | null>
}) {
  // The clip is on the body, not the frame: a `::after` on the button can then reach past the round edge without being cut off.
  return (
    <span className="absolute inset-0 overflow-hidden rounded-full">
      <span className={cn("absolute inset-0", lit ? "hidden" : !reduced && "motion-disc", paused && "[animation-play-state:paused]")}>
        {shown ? (
          <img
            src={shown}
            {...(set === null ? {} : { srcSet: set.srcSet, sizes: set.sizes })}
            alt=""
            loading="lazy"
            decoding="async"
            width={SIZES_PX[size]}
            height={SIZES_PX[size]}
            className="size-full object-cover object-top"
          />
        ) : null}
        <span className="bg-background ring-foreground/25 absolute top-1/2 left-1/2 size-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full ring-1" />
      </span>
      <span aria-hidden="true" className={cn("light-sheen absolute inset-0 rounded-full", lit && "hidden")} />
      <canvas ref={canvas} aria-hidden="true" className={cn("absolute inset-0 size-full", !lit && "hidden")} />
    </span>
  )
}

const SIZES_PX = { row: 40, hero: 112, feature: 320, fill: 200 } as const
