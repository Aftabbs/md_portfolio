# mohammedaftab.vercel.app

My portfolio. It's an experience more than a page:
- **Opening film:** a WebGL particle film you scroll through.
- **Labs:** try to break an on-device prompt-injection guard, watch an agent check its own answer, grade two answers, and clean a messy table.
- **Hold the line:** a small game where you are the guardrail.
- **Ask my agent:** a live agent that answers from my public work and shows its trace.

Projects, merged pull requests and notes sync daily from GitHub and Medium. Nothing on the page needs a hand edit.

## Run it

```bash
npm install
npm run sync      # refresh public/data/site.json (uses `gh auth token` or GITHUB_TOKEN)
npm run dev
```

`npm run build` downloads the guard model into `public/models/` (pinned revision) and builds to `dist/`. `npm run test:e2e` runs the Playwright checks on a desktop and a phone profile.

The live agent needs `GROQ_API_KEY` in the Vercel environment. Without it, Ask answers from the synced data.

## Add a project

Give a public repo the topic `showcase`. It appears after the next daily sync, with a cover drawn from its commit activity.

## Docs

- [Product](docs/PRODUCT.md)
- [Design](docs/DESIGN.md)
- [Security](docs/SECURITY.md)

Guard model: [marklkelly/bert-tiny-injection-detector](https://huggingface.co/marklkelly/bert-tiny-injection-detector) (Apache-2.0).
