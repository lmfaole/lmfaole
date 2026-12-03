"use client"

import { useSyncExternalStore } from "react"

import { Notice } from "../internal/notice"

function onConnectionChange(changed: () => void): () => void {
  window.addEventListener("offline", changed)
  window.addEventListener("online", changed)
  return () => {
    window.removeEventListener("offline", changed)
    window.removeEventListener("online", changed)
  }
}

/**
 * Says so when the device is offline. The live region is always on the page, so a change is announced once and politely; what it says is a
 * hint, because `navigator.onLine` only knows that a network exists, not that a source can be reached (MDN): nothing is disabled or hidden,
 * and a source that really fails shows its own error in its own part. Offline is not an error; the page that is on screen is the last one
 * that was fetched. Only one of these on a page, and it goes at the top.
 */
export function ConnectionBanner() {
  // Online on the server and in the first render, so the two agree; the browser's own word after that.
  const offline = useSyncExternalStore(
    onConnectionChange,
    () => !navigator.onLine,
    () => false,
  )
  return (
    <div role="status">
      {offline ? (
        <Notice icon="offline" title="Du er frakoblet">
          Det du ser er fra sist siden ble hentet. Alt kan leses som før.
        </Notice>
      ) : null}
    </div>
  )
}
