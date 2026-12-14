# 007X · Interactive recovery simulator

Track a simulated cross-chain transfer from a dropped connection through to an evidence-backed receipt. This Next.js app runs the [007X Rust engine and TypeScript SDK](https://github.com/qubi-protocol/007x) in the browser and compares the same journal with a replay by the [Express API](https://github.com/qubi-protocol/007x-backend).

## Try it in a minute

1. Start **The Missing Million**. Hit **Kill connection** while the transfer is in progress.
2. Reload the page. Reconnect and follow the same transfer through settlement. The count stays at one submission.
3. Expand the API result to compare the SHA-256 digest. Choose **Run qubi audit** to test an encrypted copy of the journal and a modified copy.
4. Export the JSON or scrub the event journal. Click **Back to missions** to clear the active simulation and try a refund or destination retry.

All missions run on synthetic data. The demo needs no wallet or credentials. Browser storage holds the active journal and completion markers. Only a validated simulation journal goes to the HTTP verifier. A network outage can prevent verification but the local replay continues. The qubi experiment protects journal delivery and makes no claim about the underlying chain.

## Local development

Use Node.js 26 and npm. Committed packages in `vendor/` come from `npm run pack:sdk` in the protocol repository. Lockfile integrity covers both tarballs.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). By default the app uses the [deployed API](https://007x-backend.vercel.app/). To use the local Express server, set `NEXT_PUBLIC_API_URL=http://127.0.0.1:4100` before development or a production build. This is a public URL. Keep keys out of it.

## Test the app

```sh
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts the production build on port 3045. Tests run desktop and mobile flows, including restoration across reload and revalidation of the exported JSON. They simulate the HTTP verifier being unavailable. Supply `BASE_URL` to test an existing deployment or `CHROMIUM_PATH` to select a local browser binary.

On Vercel use the Next.js preset and the repository root. No API secrets are required. The [art direction](ARTWORK.md) records the original illustration prompts.
