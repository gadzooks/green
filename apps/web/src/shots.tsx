/** Shows the real screens on made-up data, as the address asks, for `pnpm shots`. It never contacts a server. */
import { type Season, type TreeKind } from "@grow/engine";
import { createRoot } from "react-dom/client";
import { Grow } from "./App.tsx";
import { setTestHour } from "./Living.tsx";
import { createSandbox } from "./sandbox.ts";
import { loadToken, setTesting } from "./storage.ts";
import "@fontsource-variable/figtree";
import "@fontsource/young-serif/latin-400.css";
import "./style.css";

const asked = new URLSearchParams(location.search);
// First, so nothing reads or replaces saved copies.
setTesting(true);
setTestHour(Number(asked.get("hour") ?? 12.5));

const sandbox = createSandbox();
sandbox.setSurprise(null);
sandbox.setLook({ tree: (asked.get("tree") ?? "sequoia") as TreeKind, season: (asked.get("season") ?? "home") as Season });
sandbox.grow(Number(asked.get("workouts") ?? 28));
sandbox.leaves((asked.get("leaves") ?? "full") as "full" | "starting" | "thin");
if (asked.has("water")) sandbox.drink();
if (asked.has("friends")) sandbox.setFriends(Number(asked.get("friends")));
if (asked.has("lineup")) sandbox.setLineup(true);

// Compared only with the saved one, to notice someone signing out.
createRoot(document.getElementById("root")!).render(<Grow token={loadToken() as string} sandbox={sandbox} onLeave={() => {}} />);
