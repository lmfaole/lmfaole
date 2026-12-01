// The rows every app's settings overview starts with: the same words in every app, and the summary of the look in the order the subpage asks.
import { strict as assert } from "node:assert"
import { test } from "node:test"

import { ICONS } from "./icons.ts"
import { appPage, appearancePage, appearanceSummary } from "./settings-pages.ts"

test("the look is said as theme, effects and light, in that order", () => {
  assert.equal(appearanceSummary({ theme: "dark", effects: "off", tilt: "off" }), "Mørkt · effekter av · fast lys")
  assert.equal(appearanceSummary({ theme: "system", effects: "on", tilt: "on" }), "Som enheten · effekter på · lyset følger telefonen")
  assert.equal(appearanceSummary({ theme: "light", effects: "on", tilt: "off" }), "Lyst · effekter på · fast lys")
})

test("the appearance row is «Utseende» with what is chosen now as its value", () => {
  const prefs = { theme: "dark", effects: "on", tilt: "off" } as const
  assert.deepEqual(appearancePage("/innstillinger/utseende", prefs), {
    href: "/innstillinger/utseende",
    label: "Utseende",
    icon: "sun",
    value: appearanceSummary(prefs),
    description: "Tema, effekter, lyset og vibrasjon.",
  })
})

test("the app row is «App» and names the app it installs", () => {
  assert.deepEqual(appPage("/innstillinger/app", "Medier"), {
    href: "/innstillinger/app",
    label: "App",
    icon: "device",
    description: "Legg Medier på hjemskjermen.",
  })
})

test("both rows' icons are meanings in the icon set", () => {
  assert.ok(appearancePage("/", { theme: "system", effects: "on", tilt: "off" }).icon in ICONS)
  assert.ok(appPage("/", "x").icon in ICONS)
})
