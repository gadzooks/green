import { toTreeState } from "@grow/engine";
import { Hono } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { HTTPException } from "hono/http-exception";

const app = new Hono<{ Bindings: Env }>();

app.use("/v1/*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});

/** The write token can also read. */
const canRead = (env: Env) =>
  bearerAuth<{ Bindings: Env }>({
    token: [env.READ_TOKEN, env.WRITE_TOKEN],
    noAuthenticationHeader: { message: { error: "Missing bearer token" } },
    invalidAuthenticationHeader: { message: { error: "Malformed Authorization header" } },
    invalidToken: { message: { error: "Invalid token" } },
  });

app.get("/v1/tree", (c, next) => canRead(c.env)(c, next), async (c) => {
  const row = await c.env.DB.prepare("SELECT growth, health, as_of FROM tree_state WHERE id = 1")
    .first<{ growth: number; health: number; as_of: number }>();
  if (!row) return c.json({ error: "No tree state stored" }, 404);
  return c.json(toTreeState(row.growth, row.health, row.as_of));
});

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((error, c) => {
  // Bearer auth rejects requests by throwing a ready-made 400 or 401 response.
  if (error instanceof HTTPException) return error.getResponse();
  console.error(error);
  return c.json({ error: "Internal error" }, 500);
});

export default app;
