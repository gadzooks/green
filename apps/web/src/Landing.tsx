import { withCode } from "./api.ts";
import { useInvited, useKeptInvitation } from "./Connect.tsx";
import { Story } from "./Story.tsx";
import { loadToken } from "./storage.ts";

/** Always shows this page, even to someone signed in. */
export const isAbout = (path: string) => /^\/about\/?$/.test(path);

/** What FitGrove is, in one page. `pnpm landing` takes its picture from a real screen. `onBack` is for opening it from Settings. */
export function Landing({ onBack }: { onBack?: () => void }) {
  const code = useInvited();
  const member = onBack !== undefined || loadToken() !== null;
  const invited = member ? null : code;
  useKeptInvitation(invited);
  const demo = (kind: string) => <a className={kind} href={withCode("/demo", invited)}>Try the demo</a>;
  const start = onBack ? <><button onClick={onBack}>Back to your tree</button>{demo("button secondary")}</>
    : member ? <><a className="button" href="/">Open your forest</a>{demo("button secondary")}</>
    : invited ? <><a className="button" href={withCode("/join", invited)}>Join the forest</a>{demo("button secondary")}</>
    : <>{demo("button")}<a className="button secondary" href="/join">I have an invitation</a></>;
  return (
    <main className="landing">
      <section className="opening">
        <div className="pitch">
          <p className="name">FitGrove</p>
          <h1>Grow a{"\u00a0"}tree with every workout</h1>
          <p>{invited ? "You're invited to a forest. Every workout counts, and days off never set your tree back."
            : "Run, lift, swim or stretch. It all counts, and days off never set your tree back."}</p>
          <div className="ways">{start}</div>
        </div>
        <Story />
      </section>

      <section className="part">
        <div>
          <h2>Watch your effort add up</h2>
          <p>Log a workout in a few taps and see your tree respond. Weeks gather along a vine, so you can look back at how far you've come.</p>
          <p>Weight, goals and workout details are never shown to the forest.</p>
        </div>
        <img className="screen" src="/landing/progress.jpg" width="780" height="1520" loading="lazy" alt="A young rainforest tree by a river, above a vine with a flower for each good week" />
      </section>

      <section className="part start">
        <div>
          <h2>Every tree starts as a seed</h2>
          <p>{invited ? "Choose your kind of tree, and your first workouts start it growing."
            : member ? "The demo is a place to try everything, on made-up data."
            : "FitGrove is open by invitation for now. The demo lets anyone look around, with no account."}</p>
          <div className="ways">{start}</div>
        </div>
      </section>
      <footer><a href="/privacy">Privacy policy</a> <a href="/health-privacy">Consumer health data privacy policy</a></footer>
    </main>
  );
}
