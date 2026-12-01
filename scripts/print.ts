// What a script tells whoever runs it, on standard output. `console.log` is the debugging the lint does not keep, so a script says what it means
// to say through this; a failure is still `console.error`.
export function print(...lines: readonly string[]): void {
  process.stdout.write(`${lines.join("\n")}\n`)
}
