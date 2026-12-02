import { useId } from "react"

import { Icon } from "../icon/icon"
import { Heading, Text } from "../text/text"
import { TextField } from "../text-field/text-field"
import { PendingButton } from "../pending-button/pending-button"

export interface UsernameField {
  /** The form field's name, which the app's endpoint reads (`github`, `lastfm`, `trakt`), and the input's id. */
  name: string
  /** The field's name above it («GitHub-brukernavn»). */
  label: string
  /** The name already given, so the form opens filled in. */
  value?: string
  /** Help under the label: where the name is found, what it is used for. */
  hint?: string
  /** Why the name was not taken («Fant ingen GitHub-bruker med navnet …»), from the endpoint's redirect. */
  error?: string
  /** What the browser may fill in, as the `autocomplete` attribute; `off` by default. */
  autoComplete?: string
}

/**
 * The question an app asks before it shows anything personal: whose data to fetch. A plain HTML form (`method="post"`) to the app's
 * `action`, with no script, so it works on the server and before anything has loaded; the endpoint checks that the name exists, keeps
 * it in a cookie and sends the reader back to `back` (a hidden field), or back with the error to show beside the field. Each field is a
 * `TextField` typed exactly (no capital letter, no spelling check). Say in `description` that only public data is shown and where the name
 * is kept. One form for the names a page needs; an empty field clears its name. The button says «Hent data», and «Sjekker brukernavnet …» while the
 * endpoint checks (`listenForPendingForms` in the layout). The submit button's target reaches 0.25rem above and below it (2.5rem).
 */
export function UsernameForm({
  title,
  description,
  action,
  back,
  fields,
  headingLevel = 2,
}: {
  /** The form's heading, the question it asks. */
  title: string
  /** A line under the title: that only public data is shown and where the name is kept. */
  description?: string
  /** The app's endpoint the form is posted to. */
  action: string
  /** Where the endpoint sends the reader after, sent in a hidden field. */
  back: string
  /** The names the page needs, a field each. */
  fields: readonly UsernameField[]
  /** The heading's level in the page's outline; 2 by default, 3 inside a section. */
  headingLevel?: 2 | 3
}) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="border-border grid gap-4 rounded-lg border p-4">
      <div className="grid gap-1">
        <div className="flex items-center gap-2">
          <Icon name="person" tone="muted" />
          <Heading level={headingLevel} look="section" id={titleId}>
            {title}
          </Heading>
        </div>
        {description === undefined ? null : <Text role="quiet">{description}</Text>}
      </div>
      <form method="post" action={action} className="grid justify-items-start gap-4">
        <input type="hidden" name="back" value={back} />
        {fields.map((field) => (
          <div key={field.name} className="w-full">
            <TextField
              label={field.label}
              name={field.name}
              value={field.value}
              hint={field.hint}
              error={field.error}
              autoComplete={field.autoComplete ?? "off"}
            />
          </div>
        ))}
        <PendingButton pendingLabel="Sjekker brukernavnet …" reach>
          Hent data
        </PendingButton>
      </form>
    </section>
  )
}
