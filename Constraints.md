# Constraints

Things the AI (and anyone else working on this repo) must not do without asking first.

- **Never call Google Places or an LLM from the live API path** (`backend/app/routers/`). All external calls belong in the scoring pipeline only. This is a core architecture decision (see Architecture.md).
- **Don't change the `cafes` table shape** without first updating `docs/superpowers/specs/2026-09-01-cafe-finder-phase1-design.md` — the spec is the source of truth for the schema.
- **No new dependencies without asking** — keep the dependency list intentional, especially on the mobile side.
- **No accounts/auth/favorites/filters in Phase 1** — that's Phase 2/3 scope. Don't sneak it in "while we're in there."
- **Score field is a single combined 1-10 number**, not separate aesthetic/food scores — this was an explicit decision, don't split it back out without checking first.
- **Geographic scope is Berlin only for now** — don't add multi-city logic prematurely.
