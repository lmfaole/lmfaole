// sonarjs's cognitive complexity as an oxlint JS plugin (`jsPlugins` in oxlintrc.json), and nothing else of sonarjs. The plugin's own entry loads
// every rule, and some of them read TypeScript's JS API through ts-api-utils, which TypeScript 7 (the native compiler) no longer has; this one
// rule (S3776) does not, so it is loaded by its path. The rule is the same one sonarjs ships, under the plugin's name `sonarjs`.
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
const { rule } = require("eslint-plugin-sonarjs/cjs/S3776/rule.js")

export default { meta: { name: "sonarjs" }, rules: { "cognitive-complexity": rule } }
