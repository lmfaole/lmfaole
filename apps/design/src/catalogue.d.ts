// The virtual modules of `integrations/catalogue.ts`, as the pages see them. The imports are inside each declaration, so this file stays
// a script and its modules are ambient.
declare module 'virtual:catalogue' {
  import type { Catalogue } from './integrations/catalogue.ts'

  export const CATALOGUE: Catalogue
}

declare module 'virtual:catalogue/stories' {
  import type { StoryModule } from './lib/examples.ts'

  export const MODULES: Readonly<Record<string, StoryModule>>
}

declare module 'virtual:catalogue/components' {
  import type { ComponentType } from 'react'

  export const LOADERS: Readonly<Record<string, () => Promise<ComponentType>>>
}
