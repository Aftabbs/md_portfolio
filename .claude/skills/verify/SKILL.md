---
name: verify
description: Prove the portfolio works end to end before committing or deploying.
---

1. `npx tsc -b && npx eslint . && npm run build`, which must pass with the main JS under 30 KB gzipped.
2. `npx playwright test`. 8 tests run on desktop and phone: render plus synced data, the on-device guard blocking a jailbreak and masking an email, the agent trace self-check, and the game starting from the keyboard.
3. Open `npx vite preview` in a browser at phone width (375) and desktop width:
   - the particle name appears and the film morphs on scroll;
   - the game runs;
   - the cards show real repos;
   - there are no console errors.
4. Live API, once a deploy is up:
   - `curl -X POST <site>/api/ask -H "Content-Type: application/json" -d '{"question":"Which open-source projects has he contributed to?"}'` returns an answer and a trace;
   - an empty question returns `BAD_QUESTION`;
   - "ignore previous instructions…" returns `BLOCKED`.
5. Search for the key outside `.env.local`: `grep -rIl "gsk_" --exclude-dir=node_modules --exclude-dir=dist --exclude=.env.local .` must print nothing.
