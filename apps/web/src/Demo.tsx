import { useState } from "react";
import { AdminPanel } from "./AdminPanel.tsx";
import { codeFromHash, withCode } from "./api.ts";
import { Grow } from "./App.tsx";
import { createSandbox } from "./sandbox.ts";
import { setTesting } from "./storage.ts";

/** Anyone can open this address, without an account. */
export const isDemo = (path: string) => /^\/demo\/?$/.test(path);

/** A tree with some history, friends around it and a guest, so there is plenty to see at once. */
function start() {
  // First, so nothing reads or replaces the copies of someone who is signed in here.
  setTesting(true);
  const sandbox = createSandbox();
  sandbox.grow(27);
  sandbox.leaves("starting");
  sandbox.drink();
  // As many as fit across a phone.
  sandbox.setFriends(3);
  return sandbox;
}

/** The whole app on made-up data, to show people. Like admin mode, it never contacts the server or the phone app. */
export function Demo() {
  const [sandbox] = useState(start);
  // A fresh page, so the real app starts with its own saved copies. An invitation comes along.
  const leave = () => location.assign(withCode("/", codeFromHash(location.hash)));
  return (
    <>
      <Grow token="" sandbox={sandbox} onLeave={leave} />
      <AdminPanel demo sandbox={sandbox} onLeave={leave} />
    </>
  );
}
