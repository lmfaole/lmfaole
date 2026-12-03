import { InstallPrompt } from '@lmfaole/designsystem/components/install-prompt'
import { isSeen, parseSeen, SEEN_COOKIE } from '@lmfaole/designsystem/lib/onboarding'
import { useSyncExternalStore } from 'react'

/** Whether the offer was put away, by the `seen` cookie. */
function seenInBrowser(): boolean {
  const value = document.cookie
    .split('; ')
    .find((part) => part.startsWith(`${SEEN_COOKIE}=`))
    ?.slice(SEEN_COOKIE.length + 1)
  return isSeen(parseSeen(value), 'install')
}

/** The server reads no cookie: the page it draws has the offer put away, and the browser shows it where it was not. */
const seenOnServer = (): boolean => true

/** The cookie is read once a page; nothing tells of a change to it. */
const noChange = (): (() => void) => () => {}

/**
 * The offer to install the app, once: «Ikke nå» or an install puts it away for good, in the design system's `seen` cookie under the site's base (`/medier/`, never the origin's root, whose
 * other paths are other apps'). The cookie is read here, in the browser, and never by the server: the page is the same for every visitor, so a shared cache can keep it.
 */
export function InstallOffer() {
  const seen = useSyncExternalStore(noChange, seenInBrowser, seenOnServer)
  return <InstallPrompt appName="Medier" seen={seen} cookiePath={import.meta.env.BASE_URL} />
}
