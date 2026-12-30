import { computeTree } from "@grow/engine";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { type App, signedIn } from "./auth.ts";
import { forest } from "./forest.ts";
import { ingest } from "./ingest.ts";
import { logs } from "./logs.ts";
import { people } from "./people.ts";
import { loadPerson } from "./store.ts";

const app = new Hono<App>();

app.use("/v1/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

app.get("/v1/tree", signedIn, async (c) => {
  const { versions, logs } = await loadPerson(c.env.DB, c.var.person.id);
  return c.json(computeTree(versions, logs, Date.now()));
});
app.route("/v1", people);
app.route("/v1", logs);
app.route("/v1", ingest);
app.route("/v1", forest);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((error, c) => {
  // Auth and validation reject requests by throwing a ready-made response.
  if (error instanceof HTTPException) return error.getResponse();
  console.error(error);
  return c.json({ error: "Internal error" }, 500);
});

export default app;
