import type { Meta, StoryObj } from "@storybook/react-vite"

import { Markdown } from "../markdown/markdown"
import { Timeline, type TimelineEvent } from "./timeline"
import { poster, square, wide } from "../../../stories/sample"

/** Friday 20 November 2026, 14:00 in Oslo: a fixed now, so the pictures stay the same. */
const NOW = "2026-11-20T13:00:00.000Z"
const ago = (minutes: number) => new Date(Date.parse(NOW) - minutes * 60_000).toISOString()
const H = 60
const D = 24 * H

const KARI = { name: "Kari Nordmann", avatar: square(200, "K"), href: "https://github.com/kari" }
const OLA = { name: "Ola Hansen", avatar: square(30, "O"), href: "https://github.com/ola" }
const BOT = { name: "github-actions" }

const commit = (id: string, minutes: number, message: string): TimelineEvent => ({
  id,
  at: ago(minutes),
  kind: "event",
  icon: "commit",
  actor: OLA,
  summary: "la til commit",
  target: { label: message },
  group: "commit",
})

const PULL_REQUEST: TimelineEvent[] = [
  { id: "merged", at: ago(25), kind: "event", icon: "merge", tone: "accent", actor: KARI, summary: "merget inn i main" },
  {
    id: "checks-2",
    at: ago(48),
    kind: "event",
    icon: "success",
    tone: "success",
    actor: BOT,
    summary: "Sjekkene gikk gjennom",
    target: { label: "CI · 4 av 4" },
  },
  {
    id: "approved",
    at: ago(55),
    kind: "comment",
    icon: "review",
    tone: "success",
    actor: KARI,
    summary: "godkjente endringene",
    body: <Markdown size="sm" source="Ser bra ut nå. Takk for at du tok testen for tidssonen!" />,
  },
  commit("c8", 70, "Test dagen i Oslo-tid"),
  commit("c7", 74, "Rett avrunding av varighet"),
  commit("c6", 80, "Del opp lanes i egen funksjon"),
  commit("c5", 83, "Fjern ubrukt import"),
  commit("c4", 85, "Navngi aksens ticks"),
  commit("c3", 90, "Legg til test for collapseRuns"),
  commit("c2", 95, "Første utkast av tidslinjen"),
  commit("c1", 99, "Sett opp filer"),
  {
    id: "checks-1",
    at: ago(2 * H + 10),
    kind: "event",
    icon: "failure",
    tone: "danger",
    actor: BOT,
    summary: "Sjekkene feilet",
    target: { label: "Typecheck" },
    href: "https://github.com/lmfaole/designsystem/actions/runs/1",
  },
  {
    id: "changes",
    at: ago(3 * H),
    kind: "comment",
    icon: "review",
    tone: "warning",
    actor: KARI,
    summary: "ba om endringer",
    body: <Markdown size="sm" source={"To ting:\n\n- `dayLabel` bruker UTC-dagen, ikke Oslo sin.\n- Kan løpene av commits brettes sammen?"} />,
  },
  { id: "review-requested", at: ago(D + 2 * H), kind: "event", icon: "view", actor: OLA, summary: "ba om review fra", target: { label: "Kari Nordmann" } },
  { id: "label", at: ago(D + 2 * H + 5), kind: "event", icon: "label", actor: OLA, summary: "la til etiketten", target: { label: "komponent" } },
  {
    id: "opened",
    at: ago(D + 2 * H + 6),
    kind: "comment",
    icon: "pull-request",
    actor: OLA,
    summary: "åpnet pull requesten",
    body: <Markdown size="sm" source={"Legger til `Timeline` og `StateSteps`.\n\nSe historien til en pull request, og hvor lenge den ventet."} />,
  },
]

const ISSUE: TimelineEvent[] = [
  { id: "i-closed", at: ago(40), kind: "event", icon: "closed", tone: "accent", actor: OLA, summary: "lukket saken som fullført" },
  {
    id: "i-linked",
    at: ago(50),
    kind: "event",
    icon: "pull-request",
    actor: OLA,
    summary: "lenket en pull request",
    target: { label: "Rett sommertid i aksen", href: "#pr" },
  },
  { id: "i-assign", at: ago(3 * D), kind: "event", icon: "assign", actor: KARI, summary: "tildelte saken til", target: { label: "Ola Hansen" } },
  { id: "i-reopen", at: ago(4 * D), kind: "event", icon: "reopen", tone: "success", actor: KARI, summary: "åpnet saken igjen" },
  { id: "i-closed-1", at: ago(5 * D), kind: "event", icon: "pull-request-closed", actor: OLA, summary: "lukket saken som ikke planlagt" },
  {
    id: "i-comment",
    at: ago(5 * D + 30),
    kind: "comment",
    icon: "comment",
    actor: KARI,
    summary: "kommenterte",
    body: <Markdown size="sm" source="Jeg ser det samme i Firefox når klokken stilles om." />,
  },
  { id: "i-bug", at: ago(6 * D), kind: "event", icon: "label", tone: "danger", actor: OLA, summary: "la til etiketten", target: { label: "bug" } },
  {
    id: "i-open",
    at: ago(6 * D + 5),
    kind: "comment",
    icon: "issue",
    tone: "success",
    actor: OLA,
    summary: "åpnet saken",
    body: <Markdown size="sm" source="Aksen hopper en time ved overgang til vintertid." />,
  },
]

const DISCUSSION: TimelineEvent[] = [
  {
    id: "d-answer",
    at: ago(2 * H),
    kind: "comment",
    icon: "success",
    tone: "success",
    actor: KARI,
    summary: "svarte",
    badge: "Svar",
    body: <Markdown size="sm" source="Det nyeste står øverst, så svaret er det første du ser." />,
  },
  {
    id: "d-reply",
    at: ago(5 * H),
    kind: "comment",
    icon: "reply",
    actor: { name: "Per Berg" },
    summary: "svarte",
    body: <Markdown size="sm" source="Jeg lurer på det samme." />,
  },
  {
    id: "d-start",
    at: ago(D + 3 * H),
    kind: "comment",
    icon: "discussion",
    actor: OLA,
    summary: "startet diskusjonen",
    body: <Markdown size="sm" source="Skal en tidslinje for en diskusjon vise det nyeste først?" />,
  },
]

const play = (id: string, minutes: number, { track, album, ...extra }: { track: string; album: string } & Partial<TimelineEvent>): TimelineEvent => ({
  id,
  at: ago(minutes),
  kind: "event",
  icon: "music",
  summary: "spilte",
  target: { label: track },
  group: `album:${album}`,
  groupNoun: "spor",
  ...extra,
})

const LISTENING: TimelineEvent[] = [
  play("p1", 0, { track: "Hyperballad", album: "post", ongoing: true, icon: "listen", tone: "accent", summary: "spiller nå" }),
  play("p2", 5, { track: "Isobel", album: "post" }),
  play("p3", 10, { track: "Enjoy", album: "post" }),
  play("p4", 14, { track: "Possibly Maybe", album: "post" }),
  play("p5", 19, { track: "Cover Me", album: "post" }),
  play("p6", 22, { track: "The Modern Things", album: "post" }),
  play("p7", 26, { track: "Army of Me", album: "post" }),
  { id: "w1", at: ago(2 * H), kind: "event", icon: "tv", summary: "så", target: { label: "Twin Peaks · S1E3" } },
  play("p8", 3 * H, { track: "Teardrop", album: "mezzanine" }),
  play("p9", 3 * H + 6, { track: "Angel", album: "mezzanine" }),
  play("p10", D + 30, { track: "Glory Box", album: "dummy" }),
  play("p11", D + 35, { track: "Sour Times", album: "dummy" }),
  play("p12", D + 40, { track: "Mysterons", album: "dummy" }),
  play("p13", D + 44, { track: "Strangers", album: "dummy" }),
  { id: "f1", at: ago(D + 4 * H), kind: "event", icon: "film", summary: "så", target: { label: "Perfect Days" }, badge: "Sett før" },
]

/** A play with its album's cover, linked out to the source. */
const cover = (event: { id: string; minutes: number; track: string; album: string; hue: number }): TimelineEvent => ({
  ...play(event.id, event.minutes, { track: event.track, album: event.album }),
  target: { label: event.track, href: `https://www.last.fm/music/${event.album}` },
  picture: { kind: "album", src: square(event.hue, event.album.charAt(0).toUpperCase()) },
})

const seen = (id: string, minutes: number, event: Pick<TimelineEvent, "icon" | "summary" | "target" | "picture" | "badge">): TimelineEvent => ({
  id,
  at: ago(minutes),
  kind: "event",
  ...event,
})

const STREAM: TimelineEvent[] = [
  cover({ id: "s1", minutes: 12, track: "Hyperballad", album: "post", hue: 200 }),
  cover({ id: "s2", minutes: 16, track: "Isobel", album: "post", hue: 200 }),
  seen("s3", H, {
    icon: "film",
    summary: "så",
    target: { label: "Perfect Days", href: "https://letterboxd.com/film/perfect-days/" },
    badge: "5",
    picture: { kind: "film", src: poster(30, "P") },
  }),
  seen("s4", 3 * H, {
    icon: "game",
    summary: "spilte",
    target: { label: "Outer Wilds · 2 t", href: "https://store.steampowered.com/app/753640/" },
    picture: { kind: "game", src: wide(140, "OW") },
  }),
  cover({ id: "s5", minutes: 4 * H, track: "Teardrop", album: "mezzanine", hue: 280 }),
  seen("s6", 5 * H, {
    icon: "tv",
    summary: "så",
    target: { label: "Twin Peaks · S1E3", href: "https://trakt.tv/shows/twin-peaks" },
    picture: { kind: "show", src: null },
  }),
]

const meta = {
  title: "Components/Lists/Timeline",
  component: Timeline,
  tags: ["autodocs"],
  args: { label: "Historikk for pull request 42", events: PULL_REQUEST, now: NOW, groupNouns: { commit: "commits" } },
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
  parameters: {
    docs: {
      description: {
        component: `### Use it when

the history of one thing is shown on its page: what happened to a pull request, an issue or a discussion, or what was played and watched. Newest first, with a heading per day; comments in full, everything else as one line on the rail (Primer's timeline, GitLab's system notes).

### Do not use it when

it is a list of things that each have a page (\`List\`), a log to search (a \`Table\`), or the state it is in now (\`StateSteps\` at the top, \`StatusLine\` under a title).

### Accessibility

**Handled by the component**

- The history is an ordered list named by \`label\`; each day is an item with a heading (an \`<h3>\`) and its own list named by it, so a screen reader can go from day to day ([1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships))
- Each event reads as a sentence in order: who, what, the object, then when; the icon and its node are decoration, the words say the same ([1.1.1 Non-text Content](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content))
- The tone colours only the node, beside its icon and words; the icon keeps 4.5:1 on its node and the node 3:1 on the page (tokens \`--event-*\`, a test) ([1.4.1 Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color), [1.4.11 Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast))
- A time is relative («for 3 timer siden») in a \`<time>\` with the exact time in \`datetime\` and its title, and a day's heading gives the full date beside «I dag» ([1.3.1 Info and Relationships](https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships))
- A folded run is a native \`<details>\`: a button to the keyboard and a screen reader, with its state, that says what it holds («Vis 7 commits til») ([4.1.2 Name, Role, Value](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value))
- Each item is an anchor (\`id\`) and its time links to it, or to the event where it lives; a link out is marked as one ([2.4.4 Link Purpose](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-in-context))
- An \`event\` line with a link of its own (\`target.href\`, else \`href\`) is that link's target whole: a tap anywhere on the line follows it, and the focus ring is drawn around the line; the link still reads only its own words, and the actor's and the time's links stay their own targets above it. A \`comment\` is never one link. A fold's «Vis 7 commits til» is 40 px tall ([2.5.8 Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum))
- What goes on now has a live dot and the word «nå»; the dot pulses twice and stops ([2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide))

**You check**

- \`label\` names the thing («Historikk for pull request 42»), and the timeline stands in a section with an \`<h2>\`, so the days' \`<h3>\` fit the page's outline
- A comment's body is rendered with \`Markdown size="sm"\`, so its headings stay under the page's
- \`now\` is the time the page was made; the times are told from it

### Content

The actor first, then a short verb in the past tense and the object: «Kari godkjente endringene», «Ola la til etiketten bug», «spilte Hyperballad». The noun of a fold is plural («commits», «spor»). A badge is one word («Svar»).

### Related

\`StateSteps\`, \`Time\`, \`Disclosure\`, \`Markdown\`, \`StatusLine\``,
      },
    },
  },
} satisfies Meta<typeof Timeline>
export default meta
type Story = StoryObj<typeof meta>

/** A pull request: opened with a description, a review asking for changes, a failed check, eight commits folded behind one disclosure, an approval, the checks passing and the merge. */
export const PullRequest: Story = {}

/** An issue: a label, a comment, closed, reopened, assigned and closed as done. */
export const Issue: Story = { args: { label: "Historikk for sak 17", events: ISSUE } }

/** A discussion: newest first, the accepted answer with its badge. */
export const Discussion: Story = { args: { label: "Diskusjon", events: DISCUSSION } }

/** What was played and watched: what plays now with a live dot, and the plays of one album folded by its own noun («Vis 6 spor til»); a run never crosses a day. */
export const ListeningHistory: Story = { args: { label: "Lyttehistorikk", events: LISTENING, groupNouns: {} } }

/** One stream of what was played, watched and played again, each line with its picture in the shape of its kind: a record square, a film and a show tall, a game wide. The words start at the same place beside every shape, and a show with no picture keeps its empty frame. */
export const Pictures: Story = { args: { label: "Alt jeg har hørt, sett og spilt", events: STREAM, groupNouns: {} } }

/** No events: one sentence says so. */
export const Empty: Story = { args: { events: [] } }

/** On a phone's width: lines wrap under the actor, and the comments take the room there is. */
export const Narrow: Story = { decorators: [(Story) => <div className="max-w-[22rem]">{Story()}</div>] }
