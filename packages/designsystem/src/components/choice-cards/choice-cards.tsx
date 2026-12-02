import type { IconName } from "../../lib/icons"
import { ChoiceFieldset } from "../internal/choice-fieldset"

export type ChoiceCardOption = {
  /** What is sent when it is chosen. */
  value: string
  /** Its name, the card's label. */
  label: string
  /** A line under the label on what it means. */
  description?: string
  /** A symbol beside the label that says it faster. */
  icon?: IconName
}

/**
 * One choice of a few in a form, as native radio buttons on cards: the whole card is the label, so it is a large target, and the
 * chosen one is marked by its border, a ring and the radio itself, never by colour alone. For a setting with two to five values that
 * are worth a word each; a long list is a `NativeSelect`, several of N a `CheckboxList`. `value` is the one chosen when the page is
 * drawn. Works without JavaScript; the arrow keys move between the choices as in any radio group. `error` is the server's word, as in
 * `TextField`. The look is fixed: a card per option, under each other. Theme, effects and tilt are not built with it in an app: they
 * are `AppearanceSettings` (and `ThemeChoice`, `EffectsChoice`, `TiltChoice` for a first-run step), with the pictures to choose by.
 */
export function ChoiceCards({
  name,
  legend,
  value,
  options,
  hint,
  error,
}: {
  /** The field the chosen value is sent as, and the group's `id`. */
  name: string
  /** What is chosen, over the cards: «Tema». */
  legend: string
  /** The one chosen when the page is drawn; none, and nothing is. */
  value?: string
  /** The choices, a card each, in the order shown. */
  options: readonly ChoiceCardOption[]
  /** A line under the legend that helps choose. */
  hint?: string
  /** The server's word on what is wrong, under the legend (`FieldError`). */
  error?: string
}) {
  return (
    <ChoiceFieldset
      name={name}
      legend={legend}
      options={options}
      {...(value === undefined ? {} : { value })}
      {...(hint === undefined ? {} : { hint })}
      {...(error === undefined ? {} : { error })}
    />
  )
}
