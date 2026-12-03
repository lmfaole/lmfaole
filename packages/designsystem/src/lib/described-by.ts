/** The `aria-describedby` of a field: the ids of what describes it that are there (a hint, an error), or nothing. */
export function describedBy(ids: readonly (string | null)[]): string | undefined {
  const joined = ids.filter((id) => id !== null).join(" ")
  return joined === "" ? undefined : joined
}
