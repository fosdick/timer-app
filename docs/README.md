# Project knowledge base

Durable, account-independent handoff docs for Timer App Yoga. Written 2026-06-10 (during the
breath-timer rebuild on `dev-breath-timer`) so that any future Claude session — new machine, new
account, new context window — can pick up cold. The repo's `CLAUDE.md` points here.

## The docs

| File | What it holds |
|---|---|
| [handoff.md](handoff.md) | **Where we left off**: what is on the phone, the branch stack, open threads. Read first each session; rewritten at the end of each. |
| [ideas/](ideas/) | Feature dives, one file each, starting in Jarvis's words. Brainstormed before built. |
| [working-style.md](working-style.md) | How Jarvis works with Claude — brainstorm vs build modes, full-scope preference. **Read first.** |
| [product-direction.md](product-direction.md) | Where the app is heading: a tool for Jarvis's own practice (~30 s holds, breath work, tea/coffee/cacao) rather than a generic yoga timer. The Vagus preset and its research. |
| [design-pranayama.md](design-pranayama.md) | The locked design philosophy: grid model, aperiodic grid, practitioner principles, patterns library vision. The "why" behind the breath timer. |
| [breath-timer.md](breath-timer.md) | The breath-timer feature itself: architecture, iteration history, current state, what's open before release. |
| [release-and-builds.md](release-and-builds.md) | iOS release playbook + local build/signing setup (Apple ID facts, gotchas) + the never-eas-for-testing rule. |
| [project-state.md](project-state.md) | Snapshot of everything else: branches, feature flags, deferred items, Sound Lab, known issues. |
| [canonical-features.md](canonical-features.md) | Behaviors (and deliberate absences) that must never silently disappear — captured at go moments, in the user's words, guarded by manifest/contract/smoke tiers. |

## Continuity notes (what lives where)

- **These docs** — in the repo, travel with `git clone`. Update them when a feature ships or a
  workflow changes; they are the canonical backup of project knowledge.
- **Live Claude memory** — `~/.claude/projects/-Users-jarvisfosdick-Documents--projects-timer-app-timer-app/memory/`
  on Jarvis's Mac (start Timer App sessions in this repo's folder so they use it). Machine-local,
  keyed by the folder a session starts in. It holds only small working notes now: project state
  lives in [handoff.md](handoff.md), in git. TrueNooch keeps its own brain in its own folder;
  the two projects share nothing.
- **Claude account** — chat history on claude.ai is tied to the account, not the plan; downgrading
  to free keeps it. Claude Code transcripts/memory are local files, untouched by plan changes.
- **Sound Lab** (`../sound-lab/`) — its own git repo with a remote at
  `github.com:fosdick/sound-lab.git` (first pushed 2026-06-09). Note: the raw sound pile and
  most of `dist/` are gitignored by design — only the recipe, code, and the tracked final beds
  are backed up; raw sources are re-downloadable from Freesound.
