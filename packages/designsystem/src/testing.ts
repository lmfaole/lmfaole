// The design system's files as the tests read them: a component is its own folder (`components/list/list.tsx`, its stories and their
// pictures beside it), so a test that walks the components or the stories asks here rather than listing a folder itself.
import { readdirSync } from "node:fs"
import { join } from "node:path"

const SRC = import.meta.dirname
const COMPONENTS = join(SRC, "components")
const ROOT = join(SRC, "..")

/** The public components by name, as `./components/*` exports them (`list`, not `internal/` or `ui/`), sorted. */
export function componentNames(): string[] {
  return readdirSync(COMPONENTS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "internal" && entry.name !== "ui")
    .map((entry) => entry.name)
    .toSorted()
}

/** A component's source, absolute: `list` is `components/list/list.tsx`, `internal/action` and `ui/table` are flat. */
export function componentFile(name: string): string {
  return name.includes("/") ? join(COMPONENTS, `${name}.tsx`) : join(COMPONENTS, name, `${name}.tsx`)
}

/** Every file under `directory` that `keep` takes, absolute, without the stories' pictures. */
function walk(directory: string, keep: (name: string) => boolean): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return entry.name === "__screenshots__" ? [] : walk(path, keep)
    return keep(entry.name) ? [path] : []
  })
}

/** Every component's source under `components/`, its own and `internal/` and `ui/`, absolute: no story. */
export function componentSources(): string[] {
  return walk(COMPONENTS, (name) => name.endsWith(".tsx") && !name.endsWith(".stories.tsx"))
}

/** Every story, docs page and what they share, absolute: all of `stories/` (foundations, patterns, the overview) and the stories beside each component. */
export function storyFiles(): string[] {
  return [...walk(join(ROOT, "stories"), (name) => /\.(?:tsx|mdx)$/u.test(name)), ...walk(COMPONENTS, (name) => name.endsWith(".stories.tsx"))]
}
