import { useEffect, useRef, useState } from "react";
import type { Client } from "./api.ts";
import { healthSource, useNotices } from "./native.ts";
import { isTesting, loadReadToken } from "./storage.ts";

export type Place = "family" | "forests" | "look" | "goals" | "health" | "reminders" | "widget" | "people" | "device" | "about" | "admin";

interface Props {
  api: Client;
  /** False when connected with a read token. */
  editable: boolean;
  onOpen: (place: Place) => void;
}

/** A trail signpost with one plank for each group of settings. */
export function Menu({ api, editable, onOpen }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [owner, setOwner] = useState(false);
  useEffect(() => {
    api.me().then((me) => setOwner(me.kind === "ok" && me.data.owner));
  }, [api]);

  const notices = useNotices();

  // Admin mode has no real account, phone or token to manage.
  const real = !isTesting();
  const planks: [Place, string, string, boolean][] = [
    ["forests", "Your forests", "Switch, start one, or invite people", editable],
    ["look", "My tree", "Kind, season and a peek ahead", true],
    ["goals", "Goals", "Workouts, weight, units and timezone", editable],
    ["health", healthSource() ?? "Health", "Workouts, steps, water, food and weight", editable && real && healthSource() !== null],
    ["reminders", "Reminders", "When your tree may tell you things", editable && notices !== null],
    ["widget", "Widget and watch", "Copy the token they need", editable && real && loadReadToken() !== null],
    ["people", "People", "Replace lost access, or remove someone", editable && owner],
    ["admin", "Admin mode", "Try everything with made-up data", editable && owner],
    ["device", "Privacy and data", "Disconnect this device or delete your data", real],
    ["about", "About FitGrove", "What it is, and how it works", real],
  ];

  return (
    <>
      <button className="menu-button" aria-haspopup="dialog" aria-label="Settings" onClick={() => dialog.current?.showModal()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500v19M5 5h11l3 2.500-3 2.500H5ZM19 12.500H8L5 15l3 2.500h11Z" /></svg>
      </button>
      <dialog
        ref={dialog}
        className="signpost"
        aria-label="Settings"
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
      >
        <svg className="sprout" viewBox="0 0 64 40" aria-hidden="true">
          <path d="M32 40V20" />
          <path className="leaf" d="M32 23C31 9 20 3 6 5c2 13 12 20 26 18Z" />
          <path className="leaf" d="M32 20C33 8 43 2 56 3c-1 12-10 19-24 17Z" />
        </svg>
        <ul>
          {planks.filter(([, , , shown]) => shown).map(([place, name, about]) => (
            <li key={place}>
              <button className="plank" onClick={() => {
                // The forest screen stays, so this would stay open on top of it.
                dialog.current?.close();
                onOpen(place);
              }}>{name}<small>{about}</small></button>
            </li>
          ))}
        </ul>
        <button className="quiet" onClick={() => dialog.current?.close()}>Close</button>
      </dialog>
    </>
  );
}

/** On the other corner, so both planks sit where a thumb expects them. */
export function BackToForest({ onBack }: { onBack: () => void }) {
  return (
    <button className="plank back-plank" onClick={onBack} aria-label="Back to the forest">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5.500 8 12l6.500 6.500" /></svg>Forest
    </button>
  );
}
