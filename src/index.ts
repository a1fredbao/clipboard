import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { registerApiRoutes } from "./routes/api";
import { registerPageRoutes } from "./routes/pages";

const app = new Hono<{ Bindings: Env }>();

// Allow cross-origin requests so the React dev server can talk to the Worker.
app.use("/api/*", cors());

// API routes must be registered before the page fallback.
registerApiRoutes(app);
registerPageRoutes(app);

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status);
  }

  console.error(err);
  return c.json({ error: "Internal server error" }, 500);
});

export default app;
