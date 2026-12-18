# Timer App Yoga — Claude guide

React Native / Expo iOS app: three tabs — Pranayama (breath timer), Yoga (pose timer + Paces), HIIT.
Live in the App Store as "Timer App Yoga" (bundle id `com.example.timer-app` — a placeholder that
shipped; it is permanent now, do not "fix" it).

**Start here:** read `docs/README.md` — it indexes the project knowledge base (design rationale,
release playbook, build setup, feature history). Those docs are the durable handoff; trust them
over guesses. There is also a live memory directory (machine-local, see docs/README.md).

## Session ritual

- **Start:** read `docs/handoff.md` (where we left off), then `docs/README.md` as needed. Check
  the handoff against `git branch` and `git log`, since git is the truth.
- **During:** ideas bigger than a bug go in `docs/ideas/`, in Jarvis's words first.
- **Close** ("call it a day", "mark it", "that's a wrap"): rewrite `docs/handoff.md`: what is on
  the phone, the branch stack and what is pushed, open threads, decisions worth keeping. Commit
  it. Keep it short; lasting knowledge belongs in the other docs.
- Keep Timer App and TrueNooch separate: nothing from one project's docs or memory goes into
  the other's.

Vendor-neutral agent guidance (for any AI, not just Claude) lives in `AGENTS.md`, which points to
the same docs. This file holds the Claude-specific extras.

## Scope

Only the mobile app is in scope (repo root: `app/`, `components/`, `assets/`, `constants/`).
`admin/`, `server/`, `python-api/` (svg-pipeline) are dormant internal tooling — don't touch
unless asked. Sound Lab (audio asset prep) lives OUTSIDE this repo at `../sound-lab/`.

## Conventions

- Branches: `main` canonical · `dev-{feature}` for work · `build-v{version}-ios-submit` for
  releases (merge back to main + tag `v{version}` after submit). One concern per branch.
- TypeScript: zero errors, enforced by a pre-push hook (`npm run install:hooks`). Type
  StyleSheets with explicit interfaces (see yoga-view.tsx) to avoid union-inference errors.
- Tests: `npx jest` — pure-logic layers only (`assets/data/`, `assets/utils/`). Keep new
  domain logic pure and tested; UI components stay thin.
- Theme: GreenTheme (dark `#080B0c`, lime `#CDDC39`, light green `#7CB342`, olive `#689F38`).
  All three tabs must read as one app — shared tokens in `assets/styles/timer-app.tsx` and
  `assets/theme/`; breath tab tokens in `components/breath/breath-theme.ts`.
- Canonical features: `docs/canonical-features.md` — behaviors (and deliberate absences) that
  must never silently disappear. Capture happens at the GO moment of a feature ("going —
  canonical bits I'm hearing: X, Y — confirm?"); entries are in the user's words (Claude
  nominates, only the user ratifies). Rebuilding a component = re-verify its entries.
  A failing canonical test means canon is changing: amend the manifest in the same commit,
  or stop. Builds need an explicit go — a reply to a question Claude asked is an answer,
  never authorization.

## Build & verify

- Type check: `npx tsc --noEmit` · Tests: `npx jest`
- Run on simulator: `npx expo run:ios` (no signing needed)
- Run on iPhone: `npx expo run:ios --configuration Release --device "iPhone"` — or press ▶ in
  Xcode (`ios/TimerAppYoga.xcworkspace`, scheme Run config is set to Release).
- NEVER `eas build` for testing (cloud credits). Releases: see `docs/release-and-builds.md`.
- User does NOT want dev-client / Metro flows.
