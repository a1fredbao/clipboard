import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import {
  isValidClipboardKey,
  readClipboard,
  saveClipboard,
  validateClipboardValue,
} from "../clipboard";

interface PutBody {
  value: string;
}

interface ApiResponse {
  key: string;
  value: string | null;
}

type App = Hono<{ Bindings: Env }>;

function requireValidKey(key: string): void {
  if (!isValidClipboardKey(key)) {
    throw new HTTPException(400, { message: "Invalid key format" });
  }
}

export function registerApiRoutes(app: App): void {
  app.get("/api/:key", async (c) => {
    const key = c.req.param("key");
    requireValidKey(key);

    const value = await readClipboard(c.env.CLIPBOARD_KV, key);
    if (value === null) {
      return c.json<ApiResponse>({ key, value: null }, 404);
    }

    return c.json<ApiResponse>({ key, value });
  });

  app.put("/api/:key", async (c) => {
    const key = c.req.param("key");
    requireValidKey(key);

    let body: PutBody | null;
    try {
      body = await c.req.json<PutBody>();
    } catch {
      throw new HTTPException(400, { message: "Request body must be valid JSON" });
    }

    if (body === null || typeof body !== "object" || typeof body.value !== "string") {
      throw new HTTPException(400, { message: "`value` must be a string" });
    }

    const validationError = validateClipboardValue(body.value);
    if (validationError) {
      throw new HTTPException(413, { message: validationError });
    }

    await saveClipboard(c.env.CLIPBOARD_KV, key, body.value);
    return c.json<ApiResponse>({ key, value: body.value });
  });
}
