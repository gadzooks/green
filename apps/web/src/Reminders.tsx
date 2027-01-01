import { type Notices, saveNotices, tellApp, useNotices } from "./native.ts";

type Choice = Omit<Notices, "allowed">;
export const NO_NOTICES: Choice = { grew: false, days: [], time: "17:30" };

const DAYS: [number, string, string][] = [
  [1, "Mon", "Monday"], [2, "Tue", "Tuesday"], [3, "Wed", "Wednesday"], [4, "Thu", "Thursday"],
  [5, "Fri", "Friday"], [6, "Sat", "Saturday"], [0, "Sun", "Sunday"],
];

/** Everything starts off. People choose what they want to hear, and when. */
export function NoticeChoices({ value, onChange }: { value: Choice; onChange: (next: Choice) => void }) {
  const toggle = (day: number) =>
    onChange({ ...value, days: value.days.includes(day) ? value.days.filter((d) => d !== day) : [...value.days, day].sort() });
  return (
    <>
      <label className="check">
        <input type="checkbox" checked={value.grew} onChange={() => onChange({ ...value, grew: !value.grew })} />Tell me when my tree grows
      </label>
      <fieldset className="choices">
        <legend>When do you like to move?</legend>
        <div className="weekdays">
          {DAYS.map(([day, short, name]) => (
            <label key={day}>
              <input className="unseen" type="checkbox" aria-label={name} checked={value.days.includes(day)} onChange={() => toggle(day)} />{short}
            </label>
          ))}
        </div>
        <p className="note">{value.days.length === 0 ? "Pick days for a small hint from your tree."
          : "A small hint from your tree, unless you've already worked out. It goes quiet after four if you're away."}</p>
      </fieldset>
      {value.days.length > 0 && (
        <label>Time
          {/* Clearing the time isn't a choice, so the last one stays. */}
          <input type="time" required value={value.time} onChange={(event) => event.target.value && onChange({ ...value, time: event.target.value })} />
        </label>
      )}
    </>
  );
}

export function RemindersPage() {
  const notices = useNotices();
  if (!notices) return <p role="status">Asking your phone</p>;
  const wanted = notices.grew || notices.days.length > 0;
  return (
    <>
      <NoticeChoices value={notices} onChange={saveNotices} />
      {wanted && notices.allowed === "no" && (
        <>
          <p role="status">Your phone isn't letting FitGrove send notifications.</p>
          <button className="secondary" onClick={() => tellApp({ type: "phoneSettings" })}>Open phone settings</button>
        </>
      )}
      <p className="note">Kept on this phone. A workout can take a while to arrive from Apple Health.</p>
    </>
  );
}
