"use client"

import { useEffect, useId, useRef, useState } from "react"

import { Icon } from "../icon/icon"
import { Text } from "../text/text"
import { Button } from "../ui/button"
import { markSeen } from "../../lib/onboarding-client"

/** The event a Chromium browser fires when the page can be installed; not in TypeScript's DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

type Mode = "install" | "ios"

const isInstallEvent = (event: Event): event is BeforeInstallPromptEvent => "prompt" in event && "userChoice" in event

// Safari on iOS says it runs from the home screen with its own `navigator.standalone`.
const standalone = (): boolean => window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true)

/** Safari on an iPhone or iPad (an iPad says it is a Mac with touch), where installing is «Legg til på Hjem-skjerm» in the share menu. */
const iosSafari = (): boolean => {
  const agent = navigator.userAgent
  const ios = /iPhone|iPad|iPod/.test(agent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  return ios && agent.includes("Safari") && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(agent)
}

/**
 * The offer to install the app, once, in the flow of the front page: in a browser that can install it (Chromium's
 * `beforeinstallprompt`) a button «Installer» that opens the browser's own dialog, and in Safari on an iPhone or iPad the way to do it
 * by hand. Nothing on the server, nothing when `seen` (the `seen` cookie, `isSeen(seen, id)`), nothing in the installed app, and nothing
 * where the browser cannot install. «Ikke nå», an answer in the browser's dialog and an install record `id` under `cookiePath`, so it is
 * not offered again. `preview` shows a mode at once, for the docs only. The buttons' targets reach 0.25rem above and below them (2.5rem), as a `LinkButton`'s.
 */
export function InstallPrompt({
  appName,
  seen,
  cookiePath,
  id = "install",
  preview,
}: {
  /** The app's name, in the title «Installer …». */
  appName: string
  /** Whether the reader has answered it before, read on the server from the `seen` cookie; nothing is shown when it is. */
  seen: boolean
  /** The path the `seen` cookie is written under, the app's own. */
  cookiePath: string
  /** The name its answer is recorded under in the `seen` cookie. */
  id?: string
  /** A mode shown at once, without asking the browser: for the docs only. */
  preview?: Mode
}) {
  const [mode, setMode] = useState<Mode | null>(preview ?? null)
  const deferred = useRef<BeforeInstallPromptEvent | null>(null)
  const titleId = useId()

  useEffect(() => {
    if (seen || preview !== undefined || standalone()) return
    const onPrompt = (event: Event): void => {
      if (!isInstallEvent(event)) return
      event.preventDefault()
      deferred.current = event
      setMode("install")
    }
    const onInstalled = (): void => {
      deferred.current = null
      setMode(null)
      markSeen(id, 1, cookiePath)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    // iOS Safari has no install event to wait for: the offer of its own steps is known only here, after hydration, so the server and the first render agree.
    // oxlint-disable-next-line react/set-state-in-effect -- a browser-only check that must not run during render
    if (iosSafari()) setMode("ios")
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [seen, preview, id, cookiePath])

  if (seen || mode === null) return null

  const close = (): void => {
    deferred.current = null
    setMode(null)
    markSeen(id, 1, cookiePath)
  }

  const install = async (): Promise<void> => {
    const event = deferred.current
    if (event === null) return
    await event.prompt()
    await event.userChoice
    close()
  }

  return (
    <section aria-labelledby={titleId} className="border-border flex items-start gap-3 rounded-lg border p-4">
      <span className="pt-0.5">
        <Icon name="download" tone="muted" />
      </span>
      <div className="grid min-w-0 flex-1 gap-3">
        <div className="grid gap-1">
          <p id={titleId} className="min-w-0 font-medium [overflow-wrap:anywhere]">
            Installer {appName}
          </p>
          {mode === "install" ? (
            <Text role="quiet">Legg appen på hjem-skjermen eller i programmene, så åpner den i et eget vindu.</Text>
          ) : (
            <Text role="quiet">
              Trykk Del <Icon name="share" size="sm" tone="muted" /> og så Legg til på Hjem-skjerm.
            </Text>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === "install" ? (
            <Button type="button" onClick={() => void install()} className="relative after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']">
              Installer
            </Button>
          ) : null}
          <Button
            type="button"
            variant={mode === "install" ? "ghost" : "outline"}
            onClick={close}
            className="relative after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']"
          >
            Ikke nå
          </Button>
        </div>
      </div>
    </section>
  )
}
