import { computeTree } from "@grow/engine";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { apple } from "./apple.ts";
import { type App, signedIn } from "./auth.ts";
import { forest } from "./forest.ts";
import { forests } from "./forests.ts";
import { ingest } from "./ingest.ts";
import { logs } from "./logs.ts";
import { people } from "./people.ts";
import { loadPerson } from "./store.ts";
import { fail } from "./validate.ts";

const app = new Hono<App>();

app.use("/v1/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
});

/** Tokens must never travel unencrypted. Browsers always use HTTPS here, but scripts may not. Local servers have other names. */
app.use("/v1/*", async (c, next) => {
  const { protocol, hostname } = new URL(c.req.url);
  if (protocol === "http:" && hostname.endsWith(".workers.dev")) fail(403, "Use https");
  await next();
});

/** Several times the largest health sync, which has 100 items of each kind. */
app.use("/v1/*", bodyLimit({ maxSize: 256 * 1024, onError: (c) => c.json({ error: "That is too much data for one request" }, 413) }));

app.get("/v1/tree", signedIn, async (c) => {
  const { versions, logs } = await loadPerson(c.env.DB, c.var.person.id);
  return c.json(computeTree(versions, logs, Date.now()));
});
app.route("/v1", people);
app.route("/v1", apple);
app.route("/v1", logs);
app.route("/v1", ingest);
app.route("/v1", forest);
app.route("/v1", forests);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((error, c) => {
  // Auth and validation reject requests by throwing a ready-made response.
  if (error instanceof HTTPException) return error.getResponse();
  console.error(error);
  return c.json({ error: "Internal error" }, 500);
});

export default app;
