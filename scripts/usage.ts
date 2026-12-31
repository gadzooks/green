/**
 * Compares last week's database use with the free plan's limits, and opens a GitHub issue before the app
 * gets close. Past a limit, FitGrove stops for everyone until midnight UTC. `usage.yml` runs it every day.
 * The issue is public, so it holds only totals.
 */
import { execFileSync } from "node:child_process";

export interface Day {
  date: string;
  rowsRead: number;
  rowsWritten: number;
  /** 9 in 10 queries were at least this quick, in milliseconds. */
  slow: number;
}

/** The free plan's daily limits, checked in Cloudflare's docs on 2026-12-31. */
const LIMITS = { rowsRead: 5_000_000, rowsWritten: 100_000 };
/** Half leaves time to act before the limit. */
const WARN_SHARE = 0.5;
const WARN_MS = 100;
const DAYS = 7;
const TITLE = "Database use is getting close to a limit";

const count = (n: number) => n.toLocaleString("en-US");
const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

/** What is too high on its worst day, in words. Empty when all is well. */
export function problems(days: readonly Day[]): string[] {
  const worst = (of: (day: Day) => number) => days.reduce((a, b) => (of(b) > of(a) ? b : a));
  if (days.length === 0) return [];
  const found = ([["rowsRead", "Rows read"], ["rowsWritten", "Rows written"]] as const).flatMap(([key, name]) => {
    const day = worst((d) => d[key]);
    const share = day[key] / LIMITS[key];
    return share < WARN_SHARE ? [] : [`${name}: ${count(day[key])} on ${day.date}, which is ${percent(share)} of the daily limit of ${count(LIMITS[key])}`];
  });
  const slowest = worst((d) => d.slow);
  return slowest.slow < WARN_MS ? found : [...found, `Slow queries: 1 in 10 took ${slowest.slow.toFixed(0)} ms or longer on ${slowest.date}. The warning level is ${WARN_MS} ms`];
}

export const table = (days: readonly Day[]) => [
  "| Day (UTC) | Rows read | Of limit | Rows written | Of limit | 1 in 10 queries slower than |",
  "|---|---|---|---|---|---|",
  ...days.map((d) => `| ${d.date} | ${count(d.rowsRead)} | ${percent(d.rowsRead / LIMITS.rowsRead)} | ${count(d.rowsWritten)} | ${percent(d.rowsWritten / LIMITS.rowsWritten)} | ${d.slow.toFixed(1)} ms |`),
].join("\n");

const QUERY = `query ($account: string!, $from: Date!, $to: Date!) {
  viewer { accounts(filter: { accountTag: $account }) {
    d1AnalyticsAdaptiveGroups(limit: 1000, filter: { date_geq: $from, date_leq: $to }, orderBy: [date_ASC]) {
      sum { rowsRead rowsWritten }
      quantiles { queryBatchTimeMsP90 }
      dimensions { date }
    }
  } }
}`;
interface Reply {
  errors?: { message: string }[] | null;
  data?: { viewer: { accounts: { d1AnalyticsAdaptiveGroups: { sum: { rowsRead: number; rowsWritten: number }; quantiles: { queryBatchTimeMsP90: number }; dimensions: { date: string } }[] }[] } } | null;
}

/** Every database in the account, because they share the limit. Only full days. */
async function load(account: string, token: string): Promise<Day[]> {
  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
  const response = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { account, from: day(DAYS), to: day(1) } }),
  });
  if (!response.ok) throw new Error(`Cloudflare answered ${response.status}. Check the token and its Account Analytics permission`);
  const { errors, data } = await response.json() as Reply;
  if (errors?.length) throw new Error(`Cloudflare: ${errors.map((e) => e.message).join("; ")}`);
  const [found] = data?.viewer.accounts ?? [];
  // Without this, a wrong account would look like no use at all.
  if (!found) throw new Error("Cloudflare returned no account. Check CLOUDFLARE_ACCOUNT_ID");
  return found.d1AnalyticsAdaptiveGroups.map(({ sum, quantiles, dimensions }) => ({ date: dimensions.date, ...sum, slow: quantiles.queryBatchTimeMsP90 }));
}

const gh = (...args: string[]) => execFileSync("gh", args, { encoding: "utf8" });

async function main() {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_ANALYTICS_TOKEN: token } = process.env;
  if (!account || !token) {
    console.log("::warning::Database use isn't checked yet. Add the two secrets described in docs/deploy.md");
    return;
  }
  const days = await load(account, token);
  console.log(table(days));
  const found = problems(days);
  if (found.length === 0) return console.log("Everything is well within the limits.");
  const body = [...found.map((problem) => `- ${problem}`), "", table(days), "", "What to do is under \"When to reconsider\" in `docs/stack.md`. Close this when it is solved. If it comes back, a new issue opens."].join("\n");
  const open = (JSON.parse(gh("issue", "list", "--state", "open", "--limit", "200", "--json", "number,title,author")) as { number: number; title: string; author: { is_bot?: boolean } }[]).find((issue) => issue.title === TITLE && issue.author.is_bot);
  // Editing sends no email, so one problem doesn't notify every day.
  if (open) gh("issue", "edit", String(open.number), "--body", body);
  else gh("issue", "create", "--title", TITLE, "--body", body);
  console.log(open ? `Updated issue ${open.number}` : "Opened an issue");
}

if (import.meta.main) await main();
