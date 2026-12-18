# Settlements Playtest

The v0.7 terminal includes the packet Intro, searchable rules and items, mirrored rosters, battle setup, scratchpad, printable sheets, rule flags and post-game feedback. Settlement and Map are previews for the future Companion App. Press `?` for keyboard help and `f` or `F9` for feedback.

## Local development

Use Node 22.12+ or Node 24. Run `npm ci` and `npm run dev`, then open http://localhost:3000. For a production build, run `npm run build` followed by `npm run start`. JetBrains Mono is served locally.

## Feedback and offline use

Supply `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the server process only. Never give either a public prefix. The API writes to `public.settlements_rule_flags` and `public.settlements_playtest_feedback`. Without configuration the API returns 503 and submissions queue locally.

Run the production build on localhost or HTTPS and let the service worker finish installing before going offline. It caches the core routes and static assets. Open individual rule pages online before relying on them offline. Drafts, queued feedback and flags are stored in this browser. Retry from the status line or reconnect with the app open. Clearing site data removes pending submissions.

## Vault snapshot

The app and CI use the four committed JSON files in `src/data/generated/`. Only `npm run data:build` requires access to the live vault. It reads the Master Rules System directory in the vault checkout and writes only to this repository. Set `VAULT_PATH` to override that directory. The snapshot records the vault revision and its commit time for reproducible builds.

Run `npm run data:check` and review the generated diff before committing a refreshed snapshot. The snapshot contains 81 rules (including deferred V2-591) and 200 items.

## Verification

Run `npm run data:check`, `npm run lint`, `npm test`, `npm run build` and `npx tsc --noEmit`. After building, `npm run test:e2e` starts the production server on port 3000. Use Playwright Chromium or set `PLAYWRIGHT_CHANNEL=chrome` to run with an installed Google Chrome.
