// A component's `Playground` on its page, as an island (`client:load`): the component is named, not passed, because an island's props
// are sent to the browser as data, and it is loaded on its own (`virtual:catalogue/components`), so the page carries only its own
// component's chunk. On the server the same loader draws it, so the page reads the same before its script has run.
import { Playground } from '@lmfaole/designsystem/components/playground'
import type { Control } from '@lmfaole/designsystem/lib/playground'
import { lazy, Suspense, type ComponentType } from 'react'
import { LOADERS } from 'virtual:catalogue/components'

const loaded = new Map<string, ComponentType>()

/** The component `name`, loaded once, as a component that waits for its chunk (`lazy`). */
function componentOf(name: string): ComponentType {
  const known = loaded.get(name)
  if (known !== undefined) return known
  const load = LOADERS[name]
  if (load === undefined) throw new Error(`no loader for ${name}`)
  const component = lazy(async () => ({ default: (await load()) as ComponentType }))
  loaded.set(name, component)
  return component
}

export default function PlaygroundIsland({
  name,
  controls,
  args,
}: {
  /** The component's name, as its module exports it and as the code writes it. */
  name: string
  /** Its simple props as controls (`controlsOf`). */
  controls: readonly Control[]
  /** The first story's args that can be sent to the browser (`sendable`). */
  args: Readonly<Record<string, unknown>>
}) {
  return (
    <Suspense>
      <Playground name={name} component={componentOf(name)} controls={controls} args={args} />
    </Suspense>
  )
}
