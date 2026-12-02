"use client"

import type { ReactNode } from "react"

import type { InvokerCommand as Command } from "../../lib/html-invokers"
import { buttonVariants } from "../ui/button"

function runCommand(command: Command, target: HTMLElement | null): void {
  if (target === null) return
  if (target instanceof HTMLDialogElement) {
    if (command === "show-modal") target.showModal()
    if (command === "close") target.close()
    return
  }
  if (command === "show-popover") target.showPopover()
  if (command === "hide-popover") target.hidePopover()
  if (command === "toggle-popover") target.togglePopover()
}

const LOOKS = {
  zoom: "cursor-zoom-in rounded-md focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
  close: "",
  // `SideNav`'s «Meny»: an action's own look (`outline`), with its word visible.
  menu: buttonVariants({ variant: "outline", size: "default" }),
} as const

/**
 * INTERNAL (`Overlay`, `ImageLightbox`): a button that opens or closes the dialog or popover with the id `commandFor`, with the browser's own invoker
 * commands, so there is no state to keep and it works before the page's scripts have loaded. A browser without them
 * (Safari before 26.2, Firefox before 144) gets the same from a click handler. `look` is `close` for the overlay's own
 * close button (styled in `overlay.css`), `zoom` for a picture that opens larger and `menu` for the button that opens `SideNav`'s tree; `label` names it for a screen reader.
 */
export function CommandButton({
  command,
  commandFor,
  label,
  look,
  onInvoke,
  children,
}: {
  command: Command
  commandFor: string
  label: string
  look: keyof typeof LOOKS
  /** What else a tap does, before the command (`MediaGallery`: which item the dialog shows). */
  onInvoke?: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      command={command}
      commandfor={commandFor}
      aria-label={label}
      className={LOOKS[look]}
      {...(look === "close" ? { "data-overlay-close": "" } : {})}
      onClick={() => {
        onInvoke?.()
        if (!("commandForElement" in HTMLButtonElement.prototype)) runCommand(command, document.getElementById(commandFor))
      }}
    >
      {children}
    </button>
  )
}
