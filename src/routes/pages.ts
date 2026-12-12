import type { Hono } from "hono";
import { isValidClipboardKey, readClipboard } from "../clipboard";
import { isBrowserUserAgent } from "../user-agent";

type App = Hono<{ Bindings: Env }>;

function addNegotiationHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  const vary = headers
    .get("Vary")
    ?.split(",")
    .map((value) => value.trim())
    .filter(Boolean) ?? [];

  if (!vary.some((value) => value.toLowerCase() === "user-agent")) {
    vary.push("User-Agent");
  }
  headers.set("Vary", vary.join(", "));
  headers.set("Cache-Control", "no-store");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function registerPageRoutes(app: App): void {
  app.get("/:key", async (c, next) => {
    const key = c.req.param("key");
    if (!isValidClipboardKey(key)) return next();

    const userAgent = c.req.header("User-Agent");
    if (isBrowserUserAgent(userAgent)) {
      return addNegotiationHeaders(await c.env.ASSETS.fetch(c.req.raw));
    }

    const value = await readClipboard(c.env.CLIPBOARD_KV, key);
    const response = value === null
      ? c.text("Clipboard not found", 404, { "Content-Type": "text/plain; charset=UTF-8" })
      : c.text(value, 200, { "Content-Type": "text/plain; charset=UTF-8" });
    return addNegotiationHeaders(response);
  });

  app.get("*", (c) => c.env.ASSETS.fetch(c.req.raw));
}
