# 📋 Clipboard

> A lightweight, shareable online clipboard built on **Cloudflare Workers** + **KV** — no accounts, no fuss. Just visit a URL, paste your text, and share the link.

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers/)
[![Hono](https://img.shields.io/badge/Hono-4.x-E36002?logo=hono&logoColor=white)](https://hono.dev)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## Features

- **Instant sharing** — every clipboard lives at `https://<your-worker>.workers.dev/<key>`
- **Raw text for tools** — the same URL opens the editor in browsers and returns plain text to curl, wget, scripts, and crawlers
- **Auto-generated keys** — opening `/` generates a fresh random key in the browser and updates the URL
- **Persistent storage** — content is backed by [Cloudflare KV](https://developers.cloudflare.com/kv/), globally distributed
- **Zero infrastructure** — runs entirely on Cloudflare's edge network, no servers to manage
- **React SPA** — fast, responsive frontend served as static assets

---

## Project Structure

```
clipboard/
├── src/
│   ├── index.ts           # Hono app assembly and shared error handling
│   ├── clipboard.ts       # Clipboard key, size, TTL, and KV persistence rules
│   ├── user-agent.ts      # Browser/bot User-Agent classification
│   ├── routes/
│   │   ├── api.ts         # JSON read/write endpoints
│   │   └── pages.ts       # Browser HTML vs raw text negotiation
│   └── client/
│       ├── main.tsx       # React app entry point
│       ├── App.tsx        # Main clipboard component (key routing, editor, save)
│       └── index.css      # Styles
├── tests/
│   └── index.test.ts      # Worker routing and content negotiation tests
├── index.html            # Vite HTML shell
├── cloudflare.config.ts  # Cloudflare Workers config (KV bindings, assets)
├── vite.config.ts        # Vite + Cloudflare plugin config
├── tsconfig.json
├── bun.lock
└── package.json
```

### How it works

```
Request → Hono Worker (src/index.ts)
           ├── /api/:key → routes/api.ts → JSON ↔ clipboard.ts ↔ CLIPBOARD_KV
           └── /:key     → routes/pages.ts
                            ├── known browser UA → ASSETS → React SPA
                            └── other UA         → clipboard.ts → raw text
                                (classified by user-agent.ts: Bowser + isbot)
Other paths ───────────────────────────────────→ ASSETS
```

The Hono router stays in the Worker entry point, while route handlers and their rules live in focused modules. This keeps User-Agent detection and clipboard persistence independent from HTTP wiring.

Requests pass through the Worker first. For valid clipboard paths (`/<key>`), a known browser User-Agent receives the React SPA; other clients, including requests without a User-Agent, receive the stored text as `text/plain; charset=UTF-8`. Bot and crawler User-Agents are forced to raw text even if they include browser tokens. Unknown User-Agents also use raw text by default. Missing entries return HTTP 404 for raw requests, while browsers can open the editor to create them. The homepage and static resources are served through the `ASSETS` binding. `/api/:key` continues to use JSON regardless of User-Agent.

Browser detection is implemented in `src/user-agent.ts` with [Bowser](https://github.com/bowser-js/bowser) for known browser parsing and [isbot](https://github.com/omrilotan/isbot) for bot detection. Keeping both checks behind `isBrowserUserAgent()` means the page route does not depend on parser details.

```bash
# Read a clipboard directly from the command line
curl https://<your-worker>.workers.dev/my-key
```

Clipboard URL responses include `Vary: User-Agent` and `Cache-Control: no-store` so HTML and raw text are not reused across clients or after edits.

---

## Deployment

### Prerequisites

| Tool               | Version              | Install                                            |
| ------------------ | -------------------- | -------------------------------------------------- |
| Node.js            | >= 22.19 | [nodejs.org](https://nodejs.org)                   |
| Bun                | >= 1.4               | [bun.sh](https://bun.sh)                           |
| Cloudflare CLI      | >= 1                 | Installed with the project dependencies            |
| Cloudflare account | —                    | [dash.cloudflare.com](https://dash.cloudflare.com) |

---

### Step 1 — Install Dependencies

```bash
bun install
```

---

### Step 2 — Authenticate the Cloudflare CLI

```bash
bunx cf auth login
```

This opens a browser window to authorise the Cloudflare CLI against your Cloudflare account.

---

### Step 3 — Configure the KV Namespace

For an existing deployment, keep its namespace ID to preserve access to stored clipboard data. For a new deployment, create a namespace:

```bash
bunx cf kv namespaces create --title CLIPBOARD_KV
```

Copy the returned `id` into the binding in `cloudflare.config.ts`:

```ts
// Inside worker.env in cloudflare.config.ts
CLIPBOARD_KV: bindings.kv({
  id: "<paste production id here>",
}),
```

Local development uses simulated KV by default and does not require a separate preview namespace.

---

### Step 4 — Generate TypeScript Types

Generate the `.cloudflare/types/index.d.ts` file used by the Worker's `Env` type. Re-run this after changing bindings:

```bash
bun run cf-typegen
```

The generated types are ignored by Git. Run this command after a fresh checkout; bun run typecheck also generates them automatically.

---

### Step 5 — Local Development

```bash
bun run dev
```

Vite starts a local dev server (typically at `http://localhost:5173`). The `@cloudflare/vite-plugin` runs the Worker with locally simulated bindings; KV data is stored locally and does not touch production. Configure a remote KV binding only when you explicitly want local development to access a Cloudflare namespace.

---

### Step 6 — Deploy to Cloudflare Workers

```bash
bun run deploy
```

This runs `cf deploy`, which builds the project with Vite and uploads the Build Output in `.cloudflare/output/v1/`. The Worker script is bundled from `src/index.ts`; the React SPA, HTML, JavaScript, and CSS are included as static assets. The Vite plugin collects frontend assets automatically. No asset directory setting or move to `public/` is needed.

To validate deployment without uploading or changing live traffic, run `bun run deploy --dry-run`.

Your clipboard is now live at:

```
https://clipboard.<your-account>.workers.dev
```

> **Tip:** To use a **custom domain**, add a route or custom domain in the Cloudflare dashboard under **Workers & Pages → your worker → Settings → Domains & Routes**.

### Verification

```bash
bun run test
bun run build
bun run typecheck
```

The tests cover browser and raw clients, bot User-Agents, CUBOT Android browsers, query strings, missing content, HEAD requests, static assets, and JSON API compatibility.

---

### Updating an existing deployment

Simply re-run:

```bash
bun run deploy
```

The Cloudflare CLI builds and deploys a new Worker version using the existing bindings.

---

## Configuration Reference

| Field                        | File             | Description                                              |
| ---------------------------- | ---------------- | -------------------------------------------------------- |
| `worker.name`                       | `cloudflare.config.ts` | Worker name (also the default subdomain)                 |
| `worker.compatibilityDate`          | `cloudflare.config.ts` | Pins the Workers runtime version                         |
| `worker.env.CLIPBOARD_KV`           | `cloudflare.config.ts` | KV binding with the production namespace ID              |
| `worker.env.ASSETS`                 | `cloudflare.config.ts` | Asset binding declared with `bindings.assets()`          |
| `worker.assets.runWorkerFirst`      | `cloudflare.config.ts` | Routes requests through the Worker before serving assets |
| `worker.assets.notFoundHandling`    | `cloudflare.config.ts` | Serves the SPA for unmatched asset paths                 |
| `dependencies.bowser`        | `package.json`   | Parses known browser User-Agent strings                  |
| `dependencies.isbot`         | `package.json`   | Identifies bot, crawler, and spider User-Agent strings   |

---

## References

- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
- [Cloudflare KV Docs](https://developers.cloudflare.com/kv/)
- [Hono — Ultra-fast web framework for the Edge](https://hono.dev)
- [`@cloudflare/vite-plugin` Docs](https://developers.cloudflare.com/workers/vite-plugin/)
- [Cloudflare CLI](https://developers.cloudflare.com/cf/)

---

## License

[MIT](LICENSE)
