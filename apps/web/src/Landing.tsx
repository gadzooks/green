import { leavesFor, sizeFor, stageName } from "@grow/art";
import { CONFIG, stageFor } from "@grow/engine";
import { useEffect, useState } from "react";
import { FOLLOW_MS, Slider } from "./Slider.tsx";
import { loadToken } from "./storage.ts";
import { TreeCanvas } from "./TreeCanvas.tsx";
import { plural } from "./words.ts";

/** Always shows this page, even to someone signed in. */
export const isAbout = (path: string) => /^\/about\/?$/.test(path);

const TREE = "oak";
const MOST = CONFIG.stages.at(-1)!;
/** Where the tree settles after it grows from a seed, leaving room to drag it further. */
const FIRST = 50;
const OPENING_MS = 3500;
/** A few flowers and a first gift. The rest stays a surprise for people who join. */
const REVEALED = 3;

/** What FitGrove is, in one page. The pictures are real screens, taken by `pnpm landing`. */
export function Landing() {
  const start = loadToken() === null
    ? <><a className="button" href="/demo">Try the demo</a><a className="button secondary" href="/join">I have an invitation</a></>
    : <><a className="button" href="/">Open your forest</a><a className="button secondary" href="/demo">Try the demo</a></>;
  return (
    <main className="landing">
      <section className="opening">
        <div className="pitch">
          <p className="name">FitGrove</p>
          <h1>Grow a{"\u00a0"}tree with every workout</h1>
          <p>Run, lift, swim or stretch. Each workout grows your tree a little more, and days off never set it back.</p>
          <div className="ways">{start}</div>
        </div>
        <GrowingTree />
      </section>

      <section className="part">
        <div>
          <h2>Watch your effort add up</h2>
          <p>Log a workout in a few taps and see your tree respond. Weeks gather along a vine, so you can look back at how far you've come.</p>
        </div>
        <img className="screen" src="/landing/progress.jpg" width="780" height="1520" loading="lazy" alt="A young rainforest tree by a river, above a vine with a flower for each good week" />
      </section>

      <section>
        <div className="part together">
          <div>
            <h2>Plant a forest with your family</h2>
            <p>Everyone grows a tree of their own, and they all stand together. See at a glance how each one is coming along.</p>
          </div>
        </div>
        <picture>
          <source media="(max-width: 40rem)" srcSet="/landing/forest-phone.jpg" />
          <img className="wide" src="/landing/forest.jpg" width="1720" height="1042" loading="lazy" alt="Four trees of different kinds and sizes below snowy mountains, each with a family member's name" />
        </picture>
      </section>

      <section className="part">
        <div className="last">
          <h2>Cheer each other on</h2>
          <p>Step up to someone's tree and send a cheer. They'll know it came from you.</p>
          <p>Weight, goals and workout details are never shown to the forest.</p>
        </div>
        <img className="screen" src="/landing/cheer.jpg" width="780" height="1520" loading="lazy" alt="Theo's cypress above the sea at dusk, with a button to cheer for Theo" />
      </section>

      <section className="part start">
        <div>
          <h2>Every tree starts as a seed</h2>
          <p>FitGrove is open by invitation for now. The demo lets anyone look around, with no account.</p>
          <div className="ways">{start}</div>
        </div>
      </section>
      <footer><a href="/privacy">Privacy policy</a></footer>
    </main>
  );
}

/** The real tree. It grows up once as the page opens, then follows the slider. */
function GrowingTree() {
  const [{ workouts, duration }, setTree] = useState({ workouts: 0, duration: OPENING_MS });
  useEffect(() => setTree({ workouts: FIRST, duration: OPENING_MS }), []);
  const name = stageName(TREE, stageFor(workouts));
  return (
    <div className="stage">
      <TreeCanvas tree={TREE} season="home" growth={sizeFor(workouts, TREE)} health={leavesFor(CONFIG.weight.goalHealth)} workouts={Math.min(workouts, REVEALED)} duration={duration} label={`${name} in a meadow`} />
      <div className="grower">
        <Slider label={name} detail={plural(workouts, "workout")} min={0} max={MOST} value={workouts} onChange={(count) => setTree({ workouts: count, duration: FOLLOW_MS })} />
      </div>
    </div>
  );
}
