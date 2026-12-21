# AGENTS.md — Dental Clinic OS Working Rules

Follow these rules in every task on this repository:

1. Change only what the current task asks. No redesign, no unrelated refactoring.
2. Before editing, read the relevant files and confirm the issue exists. If it does not, say so and stop.
3. Never delete data, reset the database, or run `reset-for-production.ts`.
4. Money is exact decimal (`src/lib/decimal.ts`), never float.
5. Every query and foreign key must be scoped by `clinic_id`.
6. All UI text supports Arabic (RTL) and English.
7. After each task run `npx tsc --noEmit` and the tests, and report changed files and real results. Never claim a test passed if you did not run it.
