# Changes in this copy

This is a changed copy of [gstack](https://github.com/garrytan/gstack), made for
use inside NORC, where a Claude Code session runs a skill from a folder NORC
delivers into the run instead of from `~/.claude/skills/gstack`.

- Upstream: `https://github.com/garrytan/gstack`, commit
  `1f246e3505eac788abf570d1e3f552ef939bee7f` (version 1.91.278.0).
- Licences: unchanged. `LICENSE` (MIT, Copyright (c) 2026 Garry Tan),
  `NOTICE.md` and `licenses/` are upstream's files, byte for byte, and ship
  with every copy of this one.
- This copy is not made, reviewed or endorsed by gstack's author or by
  Y Combinator. The names "gstack", "GStack", "Garry Tan", "YC" and
  "Y Combinator" appear here only to say where the work comes from and what was
  taken out; they are not used to promote NORC.

`README.md` is upstream's, with three lines added on top that say so and point
here.

Only the router and four skills are rendered for NORC: `SKILL.md`,
`office-hours`, `plan-ceo-review`, `plan-design-review`, `plan-eng-review`.
Every other skill folder is upstream's, untouched.

## 1. The Y Combinator pitch is removed

The method of `/office-hours` is kept whole: every phase, question, gate and the
Founder Signal Synthesis. What is gone is the part that advertises.

| File | Change |
|---|---|
| `office-hours/SKILL.md.tmpl` | Description, title and role: "YC Office Hours" → "Office Hours", "a YC office hours partner" → "an office hours partner". Heading "Phase 2A: Startup Mode — YC Product Diagnostic" → "… — Product Diagnostic". The sentence "Phase 6 (Founder Resources) appends a second `mode: "resources"` entry." and the words "for now (populated after resource selection in Phase 6)" removed: they described the removed section. |
| `office-hours/sections/design-and-handoff.md.tmpl` | Removed from the first-session closing: Beat 2 ("One more thing.") and Beat 3 ("Garry's Personal Plea": three notes, the question "Would you consider applying to Y Combinator?", `open https://ycombinator.com/apply?ref=gstack`). Removed from the returning-user closing: the line "No pitch this time. You already know about YC. …" and its two tone examples. Removed: the section "Founder Resources (all tiers)" (34 links, its opt-out, its two log blocks, its `open` offer). The four "Then proceed to Founder Resources below." now read "Then proceed to Next-skill recommendations below."; `RESOURCES_SHOWN(_COUNT)` left the list of profile fields Step 1 uses. |
| `scripts/resolvers/preamble/generate-voice-directive.ts` | "GStack voice: Garry-shaped product and engineering judgment." → "GStack voice: product and engineering judgment." |
| `bin/gstack-skill-start` | The one-time "Boil the Ocean" introduction no longer carries the garryslist.org link nor the offer to `open` it. |
| `ETHOS.md` | The line "Read more: https://garryslist.org/posts/boil-the-ocean" removed. |

`founder_resources` stays a known key of `bin/gstack-config`; nothing reads it
any more in `/office-hours`. The key was not used to hide the list because it
is a setting kept on each machine, on by default, and the 34 links would still
have shipped in the text.

## 2. A `norc` host

`hosts/norc.ts` (new), registered in `hosts/index.ts`.

The agent in a NORC run is Claude Code, so the host renders the skills exactly
as the `claude` host does and then applies its own rewrites. This needed one
addition to the generator, `generation.renderAs`:

| File | Change |
|---|---|
| `scripts/host-config.ts` | `generation.renderAs` (optional), and its validation. |
| `scripts/gen-skill-docs.ts` | A host with `renderAs` is rendered as that host (resolvers, frontmatter, on-demand sections, in-tree output paths), with its own `suppressedResolvers`, `pathRewrites` and `toolRewrites` on top. `--host all` leaves such a host out. A rewrite of such a host that matches nothing is a generation error. |

What `hosts/norc.ts` declares:

- **Paths.** `~/.claude/skills/gstack` and `$HOME/.claude/skills/gstack` become
  `${GSTACK_ROOT:-${NORC_PACKS_DIR:-.norc-packs}/gstack}`: an exported
  `GSTACK_ROOT` if there is one, else `gstack` in the folder NORC's runner links
  delivered skill folders into. No rendered file names `~/.claude/skills/gstack`.
  The `.tmpl` sources still do, as upstream writes them: every host's render
  starts from that literal.
- **Aside.** The resolvers `ASIDE_RESEARCH` ("Web research runs in Aside") and
  `THIRD_PARTY_ACTIONS` ("Third-Party Web Actions") render nothing.
- **A note** ahead of the preamble's STATUS rules: where the root is, never run
  `open`, never use or recommend Aside or another browser, research with
  WebSearch under the same read-only / untrusted / sanitize rules.
- **Four literal lines of `/office-hours`:** the search question said to the
  person no longer names Aside; the wireframe render runs with gstack's own
  `GSTACK_SKIP_ASIDE=1`; "no browser" is reported with the path of
  `sketch.html` instead of a suggestion to install Aside; the builder-journey
  file is named with `echo` instead of opened with `open`.
- **gstack's own set-up question about learnings** (the "Prior Learnings" block,
  full mode: "gstack can search learnings from your other projects… A) Enable
  B) Keep project-scoped") is replaced by one line: learnings stay with this
  project, the person is never asked, `cross_project_learnings` is never set.
  In a real NORC run it was the FIRST question a business owner got, before
  anything about their project. Two literal rewrites in `hosts/norc.ts` (the
  lead sentence has two renders); four rendered files carry the block.
- **`--managed`** on the three runtime commands (section 3), and a header line in
  each rendered file saying it differs from upstream.

## 3. `--managed` on three runtime commands

For a copy a platform delivers and keeps up to date. The `norc` render passes it.

| File | With `--managed` |
|---|---|
| `bin/gstack-skill-start` | No update check (no request to GitHub), none of the one-time blocks (upgrade offer, feature notice, writing-style question, "Boil the Ocean" introduction, telemetry question, proactive question, first-run tips, routing rules written to CLAUDE.md, vendoring warning, artifacts-sync question), no usage record. The session kind is unchanged: an interactive session still asks its questions. |
| `bin/gstack-skill-end` | No usage record, no telemetry. |
| `bin/gstack-telemetry-log` | Records and sends nothing. |

Without the flag the three behave as upstream's.

## 4. Regenerated

`bun run scripts/gen-skill-docs.ts --host norc` wrote:

- `SKILL.md`
- `office-hours/SKILL.md`, `office-hours/sections/{preamble,phase-2a-startup-diagnostic,phase-2b-builder-brainstorm,design-and-handoff}.md`
- `plan-ceo-review/SKILL.md`, `plan-ceo-review/sections/{preamble,checklist,review-sections}.md`
- `plan-design-review/SKILL.md`, `plan-design-review/sections/{preamble,checklist,review-sections}.md`
- `plan-eng-review/SKILL.md`, `plan-eng-review/sections/{preamble,checklist,review-sections}.md`
- `gstack/llms.txt` (the description line of `/office-hours`)

`plan-design-review/SKILL.md` and `plan-design-review/sections/review-sections.md`
carry material derived from Apache-2.0 works (see `NOTICE.md`). Here the second
differs from upstream by paths and its header line only; the first also by the
`--managed` flags, the note of section 2 and the id of the shared preamble.

## 5. Where state goes in a NORC run

NORC's runner delivers this copy read-only at `<run folder>/.norc-packs/gstack`
and exports `NORC_PACKS_DIR=<run folder>/.norc-packs` (absolute). The state-root
chain has one more slot, after the three explicit variables and before
`CLAUDE_PLUGIN_DATA` and `$HOME/.gstack`:

    GSTACK_STATE_ROOT → GSTACK_HOME → GSTACK_STATE_DIR
      → NORC_PACKS_DIR set: <its parent>/.gstack-state
      → CLAUDE_PLUGIN_DATA → $HOME/.gstack → .gstack

So in a NORC run state lives in the run's own folder with nothing to set from
outside: never in the read-only copy, never in the person's `~/.gstack`. Why: a
real run had `GSTACK_STATE_ROOT=.gstack-state` (relative) and the session ran
`cd ./.norc-packs/gstack && ./bin/gstack-config set …` — `mkdir: .gstack-state:
Permission denied`, the path having resolved inside the copy; with no variable
at all the state would have gone to `~/.gstack`.

Both twins changed (`bin/gstack-state-root.sh`, `lib/state-root.ts`), with
`docs/state-root.md`, the comments of `bin/gstack-config` and `bin/gstack-paths`,
and the tests that pin the chain (`test/state-root-parity.test.ts`,
`test/gstack-state-root-override.test.ts`, `test/state-root-one-variable.test.ts`,
`test/state-root-config-merge.test.ts`, `test/gstack-paths.test.ts`,
`test-setup.ts`): `bun --no-install test` on those seven files, 111 pass.
Checked for real with no model: from inside the copy, with only `NORC_PACKS_DIR`
set, `gstack-config set` wrote `<run folder>/.gstack-state/config.yaml`, nothing
in the copy and nothing under `~/.gstack`. Reading the merged privacy keys from
`$HOME/.gstack/config.yaml` is unchanged (read-only).

## 6. What a NORC run never does on the machine it runs on

A review of this copy as NORC delivers it (NORC's `docs/packs/reviews/scoping.md`, 2026-11-30) found that
`--managed` did not cover the machine owner's own things, and that outside reviews were on by default. A NORC run
is a platform's run for somebody else's project, on a machine that may be a person's own computer: so, by
construction and not by an instruction to the agent —

- **Outside reviews read as turned off.** `codex_reviews` reads `disabled` whenever `NORC_PACKS_DIR` is set,
  whatever a config file says and even after a `set` (both twins: `gstack_config_select` in
  `bin/gstack-state-root.sh`, `readConfigKeyWithRoot` in `lib/state-root.ts`). Every reader goes through them
  (`gstack-config get`, the consent check of `bin/gstack-codex-probe`, `lib/outside-consent.ts`), so no runner
  starts and nothing a person says goes to another AI service. `gstack-paths --explain` says why.
- **No "Brain Context".** `bin/gstack-brain-cache` answers `get` as for a cache never filled (exit 2) and does
  nothing else: it would run the machine owner's `gbrain` and print their profile and notes.
- **`gstack-skill-start --managed`** no longer writes a lease (it exists for `gstack-upgrade`), skips the whole
  artifacts-sync section (which read `~/.gstack-artifacts-remote.txt`, `~/.gbrain/config.json`, `~/.claude.json`,
  ran `gbrain` and could pull or push the owner's artifacts repository) and prints `ARTIFACTS_SYNC: off`; the
  session kind is `interactive` whatever the machine carries (`OPENCLAW_SESSION`, `GSTACK_SESSION_KIND`,
  `GSTACK_HEADLESS`), so the skill never answers its own questions. **`gstack-skill-end --managed`** drains and
  pushes nothing.
- **No fall-back into the owner's own gstack**: `bin/gstack-codex-probe` logs through this copy's own program;
  `lib/aside-render.ts` no longer looks under `~/.claude/skills/gstack` in a NORC run.

Tests: `test/norc-run.test.ts` (8), and the golden of `gstack-paths --explain` for a NORC run. The same 20 test
files around these programs give the same results on the commit before and on this one.

- **A question before every web search.** The CEO and eng plan reviews searched without asking (and through
  "Aside" blocks this render no longer has). They now carry the same privacy gate as `/office-hours` — ask first,
  generalized terms only, the session's own WebSearch tool — and `/office-hours` says its search without Aside
  (six literal rewrites in `hosts/norc.ts`).

Left as text, covered by NORC's own rules for the agent rather than by this copy: the "Brain Context" and
outside-voice paragraphs are still in the rendered skills (their programs now answer "missing" / "turned off");
the router names skills this copy does not deliver; a few sentences still say `~/.gstack`, `./setup` or
`/gstack-upgrade`; `/office-hours` still describes rendering its wireframe in a browser.

## Working on this copy

- Regenerate with `bun run scripts/gen-skill-docs.ts --host norc`. Nothing is
  downloaded.
- `bun run gen:skill-docs` (the `claude` host), `scripts/build.sh` and `./setup`
  write the `claude` render back over the five folders above. After any of them,
  run the `norc` render again.
- The other skills' rendered files were left as upstream's, so they still carry
  the old voice line and upstream's freshness check reports them stale. To bring
  them in line: `bun run scripts/gen-skill-docs.ts --host claude`, then
  `--host norc`.
- Upstream's tests that count hosts, read the README host table or look for the
  removed text fail in this copy. They were not changed.
  Counted on 2026-11-30 by running the same 25 test files (the generator, the
  hosts, `gstack-config`, learnings, the preamble, skill-start/-end) in a scratch
  duplicate of upstream and of this copy: 20 files give the same result in both,
  5 differ, each for a reason above —
  - `host-config.test.ts` (9): the host count and the README / `./setup` host
    tables (the `norc` host is in neither), the three golden `ship` renders (the
    voice line without the pitch), and "no host carries `includeSkills`" (the
    `norc` host renders five skills only);
  - `gstack-skill-start.test.ts` (1): "every host render starts with ONE plain
    gstack-skill-start command" (the `norc` render passes `--managed`);
  - `gen-skill-docs-idempotency.test.ts` (1) and `plan-mode-preamble-setup.test.ts`
    (1): the other skills' rendered files left as upstream's;
  - `gstack-config-defaults.test.ts` (1): the default `founder_resources` has no
    reader left (its only reader was the removed pitch). The key is still there,
    unused.
  The files that cover what sections 2 and 5 changed last — learnings (three
  files), `gstack-learnings-search`, `gstack-config-cross-project`, and the seven
  state-root files — pass the same in both.
