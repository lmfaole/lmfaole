import type { IconName } from "./icons"

export type { PictureContext, PictureKind } from "./picture-kinds"

/**
 * The words the components share, so the same thing is said the same way everywhere and an app learns it once:
 * a link to somewhere is always `{ href, label, icon? }`, a colour of meaning always a `Tone`, a line or two under a
 * title always `description`, a list's items always `rows` and a chart's always `data`. What is a picture takes it as `src`
 * (`Picture`, `AlbumSleeve`); what has a picture among other things takes it as `picture` (a row, `DetailHeader`, `NowPlayingCard`). A component narrows these (a `Tone` without `destructive`), it does not invent its own.
 */

/** The colour of meaning: `muted` for what is said quietly, `destructive` for what went wrong. */
export type Tone = "default" | "muted" | "destructive"

/** Where a link or a button that goes somewhere goes: its target and what it says, in full («Se alle pull requests»). */
export interface LinkTo {
  /** Where it goes. */
  href: string
  /** What it says, in full: the words a screen reader hears, never «Les mer» on its own. */
  label: string
  /** Its icon, where the links beside it have one. */
  icon?: IconName
}

/**
 * An action that does something here instead of going somewhere: its words, its icon where the actions beside it have one, and what it does.
 * Only a client component (an island) has one, since a handler cannot cross from the server; on the server an action is a `LinkTo`.
 */
export interface ActionTo {
  /** What it does, in full, as its words. */
  label: string
  /** Its icon, where the actions beside it have one. */
  icon?: IconName
  /** What it does when it is chosen. */
  onSelect: () => void
}

/** Where words or data come from, named and linked where it has an address: `{ label: "Wikipedia", href }`. Drawn as «Tekst fra …». */
export interface Source {
  /** Its name («Wikipedia»), after «Tekst fra». */
  label: string
  /** Its address: the name links to it. */
  href?: string
}

/** A page under this page: where it goes, its name and its icon. */
export interface SubPage extends LinkTo {
  icon: IconName
  /** What the page is, in one line: the reader decides from it, so it says what is on the page, not what the page is called. */
  description?: string
  /** What is chosen there now, in a few words («Mørkt · effekter av», «snowpony69 og lmfaole»): the overview of a settings page. Shown under the name, before `description`. */
  value?: string
}

/** One value per category, the shape every chart here draws. */
export interface ChartDatum {
  /** The category, as the axis and the tooltip's title show it: «1990s». */
  label: string
  /** Its value, drawn and named in the tooltip. */
  value: number
}

/** Where a permission the app asks for stands: still being read, not asked, being asked, given, refused, not in this browser, or failed. */
export type PermissionCardState = "checking" | "prompt" | "pending" | "granted" | "denied" | "unsupported" | "error"
