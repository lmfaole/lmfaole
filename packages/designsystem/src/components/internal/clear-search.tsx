"use client"

import { useSyncExternalStore } from "react"

import { ActionLink } from "./action"

/** The address does not change under the page while it is shown: nothing to listen to. */
const neverChanges = () => () => {}

/** This page's address without the search and the page number, the other filters kept. */
function withoutSearch(): string {
  const url = new URL(window.location.href)
  url.searchParams.delete("q")
  url.searchParams.delete("side")
  return `${url.pathname}${url.search}${url.hash}`
}

/**
 * INTERNAL (`EmptyState reason="no-results"`): «Tøm søket», the way out of a search that found nothing. It is a link to the same page
 * without the search (`q`) and without a page number, the other filters kept; before the script has run it goes to the page with no query at all.
 */
export function ClearSearch() {
  // «?» on the server and in the first render, so the two agree; the page's own address without the search after that.
  const href = useSyncExternalStore(neverChanges, withoutSearch, () => "?")
  return (
    <ActionLink href={href} icon="close" look="primary" central>
      Tøm søket
    </ActionLink>
  )
}
