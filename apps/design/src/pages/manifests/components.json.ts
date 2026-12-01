// `/design/manifests/components.json`: the catalogue as data, every component the package exports with its props and the named types
// they take, for a tool or an agent that builds with the design system. The same catalogue the pages are drawn from, built ahead of time.
import type { APIRoute } from 'astro'
import { CATALOGUE } from 'virtual:catalogue'

export const prerender = true

export const GET: APIRoute = () =>
  new Response(JSON.stringify({ version: CATALOGUE.version, components: CATALOGUE.components }, null, 2), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
