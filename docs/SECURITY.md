# Security

- **Groq key:** lives only in the Vercel environment (`GROQ_API_KEY`). It never reaches the browser or git, and `.env.local` is ignored.
- **`/api/ask`:**
  - questions are 1 to 300 characters;
  - a server-side injection screen runs on each one;
  - limits are 5 questions per visitor an hour and 80 per instance a day;
  - calls to Groq time out after 15 s;
  - the model answers only from public data compiled at build time, and has no tools or browsing.
- **Browser screening:** an on-device classifier checks every question first. Blocked questions and questions containing contact details are never sent.
- **Headers:** a strict CSP (scripts from self and jsdelivr for the ONNX runtime only), HSTS, nosniff, `frame-ancestors 'none'`, and a Permissions-Policy that denies the camera, microphone and location.
- **Untrusted data:** synced text (repo descriptions, PR titles, note titles) is HTML-escaped before rendering.
- **Model:** `marklkelly/bert-tiny-injection-detector`, Apache-2.0, pinned by revision and served from this site. Its LICENSE and NOTICE ship next to it.
