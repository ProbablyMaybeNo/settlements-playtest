# Settlements Playtest

M1 includes the packet Intro, responsive terminal navigation, keyboard help and a committed rules snapshot. Rules, Roster and Battle are staged windows. Settlement and Map are offline Companion App previews.

## Local development

Use Node 22.12+ or Node 24. Run `npm ci` and `npm run dev`, then open http://localhost:3000. For a production build, run `npm run build` followed by `npm run start`. Both fonts are served locally.

## Vault snapshot

The app and CI use the four committed JSON files in `src/data/generated/`. Only `npm run data:build` requires access to the live vault. It reads the Master Rules System directory in the vault checkout and writes only to this repository. Set `VAULT_PATH` to override that directory. The snapshot records the vault revision and its commit time for reproducible builds.

Run `npm run data:check` and review the generated diff before committing a refreshed snapshot. M1 expects 81 rules (including deferred V2-591) and 200 items.

## Verification

Run `npm run data:check`, `npm run lint`, `npm test`, `npm run build` and `npx tsc --noEmit`. After building, `npm run test:e2e` starts the production server on port 3000. Use Playwright Chromium or set `PLAYWRIGHT_CHANNEL=chrome` to run with an installed Google Chrome.
