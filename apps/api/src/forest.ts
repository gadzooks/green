import { computeTree, type Season, type TreeKind } from "@grow/engine";
import { Hono } from "hono";
import { type App, canWrite, signedIn } from "./auth.ts";
import { loadMembers, SHARING, type Sharing } from "./store.ts";
import { oneOf, readBody, text } from "./validate.ts";

export interface ForestTree {
  id: number;
  name: string;
  you: boolean;
  tree: TreeKind;
  season: Season;
  stage: number;
  growth: number;
  /** Null when this person shares only growth, because leaves show how their weight is going. */
  health: number | null;
}

export const forest = new Hono<App>();
forest.use("/forest", signedIn, canWrite);

/** Sharing goes both ways: only members see the other members. */
forest.get("/forest", async (c) => {
  const { id } = c.var.person;
  const me = await c.env.DB.prepare("SELECT name, sharing FROM people WHERE id = ?").bind(id).first<{ name: string; sharing: Sharing }>();
  const members = me!.sharing === "none" ? [] : await loadMembers(c.env.DB);
  const trees = members.map((member): ForestTree => {
    const { tree, season, stage, growth, health } = computeTree(member.versions, member.logs, Date.now());
    return { id: member.id, name: member.name, you: member.id === id, tree, season, stage, growth, health: member.sharing === "leaves" ? health : null };
  });
  return c.json({ name: me!.name, sharing: me!.sharing, trees });
});

forest.put("/forest", async (c) => {
  const body = await readBody(c.req);
  const name = text(body, "name", 40);
  const sharing = oneOf(body, "sharing", SHARING);
  await c.env.DB.prepare("UPDATE people SET name = ?, sharing = ? WHERE id = ?").bind(name, sharing, c.var.person.id).run();
  return c.body(null, 204);
});
