# Plan: Krillocity & Krillion Auto-Red/Gold Extension (MV3)

## Summary
Build a Manifest V3 Chrome Extension in `d:\Test5` targeting `https://playdaily.org/krillocity` (and `/krillion`) that automatically detects live prompts, generates and retrieves obscure (`rare`, `deepcut`, `krillion`) answers without requiring external AI API keys, auto-submits them at adaptive safe pacing, and persists learned red/gold answers into a manageable local bank.

## Architecture & File Structure
- `manifest.json` — MV3 manifest (`storage`, host permissions for `playdaily.org`, `en.wikipedia.org`, `www.wikidata.org`), content scripts, `MAIN`-world fetch hook, background service worker, popup UI.
- `src/shared/normalize.js` — Exact `NFD` accent-stripping & deduplication logic matching Krillocity's client normalization, plus tier priority constants (`krillion > deepcut > rare > schooler > tooclever > plankton`).
- `src/data/seed-bank.json` — Curated seed bank of 60+ common prompt categories pre-loaded with rare/deep-cut answers and Vietnamese/numbered tricks.
- `src/content/trick-generators.js` — Offline pattern generators (Vietnamese dishes/noodles `pho ga`, `pho bo`, `my cay cap do 1..20`; holdable objects/weapons `m1 gun`..`m20 gun`; aircraft/space `f1 plane`..`f35 plane`, `apollo 1..17`; numbered series & obscure prefixes).
- `src/background/wiki-lookup.js` & `src/background/service-worker.js` — CORS-free Wikipedia (`List of ...` + search) and Wikidata (`wbsearchentities` + SPARQL) obscure-entity fetcher + `chrome.storage.local` bank persistence.
- `src/inject/page-hook.js` — `MAIN`-world `fetch` interceptor capturing `/api/krillion/blitz/lineup` (prompts) and `/api/krillion/blitz/answer` (tier/points/accepted/suggest/shut/too fast) via `window.postMessage`.
- `src/content/auto-runner.js` — Adaptive submission queue (~280ms base pacing, dynamic backoff on `"too fast"`, auto-accept `suggest`, stop on `shut`/round end/limit).
- `src/content/overlay.js` & `src/content/overlay.css` — Compact draggable corner HUD with Full Auto toggle, `Alt+A` pause/resume, tier-colored live feed, and pacing status.
- `src/popup/popup.html`, `src/popup/popup.js`, `src/popup/popup.css` — Bank & Trick Manager (search/filter by tier, add/edit/delete, Export/Import JSON).
- `tests/engine.test.mjs` — `node --test` unit suite for normalization, trick generators, prompt parsing, and bank ranking.

## Acceptance Criteria
1. Extension loads cleanly as Unpacked in Chrome/Edge on `https://playdaily.org/krillocity` and `/krillion`.
2. When a round enters the answering phase, Full Auto immediately submits ranked `krillion`/`deepcut`/`rare` candidates from Learned Bank + Seed Bank + Trick Generators + live Wiki/Wikidata stream without triggering duplicate or uncontrolled `"too fast"` loops.
3. Every server response is captured and persisted: `rare`/`deepcut`/`krillion` hits are promoted for future rounds, and `"not an answer"` rejections are cached so they are never retried for that prompt.
4. Popup allows inspecting, editing, adding custom tricks, and exporting/importing the Question & Answer Bank as JSON.
5. All unit tests (`node --test`) and syntax/manifest checks pass with 0 errors.

## Out of Scope
- Paid external LLM API integrations (Gemini/OpenAI keys) — excluded per user choice.
- Server-side bypassing or tampering with `/api/krillion/blitz/file` or client auth tokens — submits strictly through the official UI form/input flow.
