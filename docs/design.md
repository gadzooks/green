# Design

Why FitGrove looks and behaves the way it does. Exact rules and numbers live in the `CLAUDE.md` files and `packages/engine/src/config.ts`. If they disagree with this file, they win. How the code is organized is in `architecture.md`.

Decided 2026-12-30. **Owner** marks a decision the owner asked for. The rest were proposed by Claude and merged in PR #1, so they are open to change.

## The idea

A healthy habit grows a tree from a seed into a giant. The app should make someone want to see what happens next, and never make them feel bad for resting.

**The underlying theme: the app invites people to do healthy things. (Owner)** Every feature should make the next healthy thing look inviting.

Four principles settle most questions:

1. **Reward, don't punish.** Missed days cost nothing and are never mentioned.
2. **Anyone can thrive.** Not everyone is losing weight, so a tree looks lush from the first day.
3. **Logging is the fun part.** The easiest habits get the fewest taps.
4. **Health numbers stay private.** Friends see trees, not weights.

## The forest is home

- The forest of friends who joined is the main view. Your own tree is one tap away. **(Owner)**
- **One screen, no scrolling. (Owner)** The scene fills whatever the controls leave. The weeks on the vine sit right under it, above the logging buttons.
- **The forest's name hangs across the tree tops** as a banner. **(Owner)** Tapping it lists everyone, what you share, and your other forests.
- **One forest on screen at a time. (Owner, 2026-12-31)** Someone can be in several, such as Family and Friends. The app opens the one looked at last. Everyone at once would crowd a phone. Tapping the forest's sign lists them all, with a button to start another **(Owner)**. Swiping the picture up or down goes to the next forest, and sideways, up close, to the next tree **(Owner)**. Forests use up and down because a big one already scrolls sideways. Everything a swipe does can also be done by tapping, since nobody can see a swipe.
- **Nobody is added without saying yes. (Owner, 2026-12-31)** An invitation names the forest and who is in it. Tapping a tree still steps up to it, and from there you can invite that person to another forest. Their name hangs on a sign at the top, so it is clear whose tree it is. Yours says "My tree" on a yellow sign, the color of your name in the forest **(Owner)**. What someone shares is chosen for each forest, and leaves start private.
- **Goals live in an acorn. (Owner)** It fills up toward the next stage and wiggles when the next workout brings something new. Tapping it opens the numbers.
- **Step closer to any tree,** by tapping it or spreading two fingers, and send a cheer from there. Close them, or tap the Forest plank, to step back. **(Owner)**
- **Your own tree stands at the center, in front. (Owner)** The others keep their order around it, so everyone sees themselves in the middle.
- Your tree sets the scenery of your first forest. **Each other forest gets a landscape of its own, and no two of yours are alike. (Owner)** It is worked out from the forest (`landscapes` in the engine), not stored or chosen, so there is nothing to set up. Most of the time everyone in a forest sees the same one.
- **Moving feels like moving. (Owner)** The next forest or tree slides in the way you swiped, as the old one slides out.
- **Pinch to look around a forest (Owner)**, then drag. Names keep their size. Zooming never opens anything: only a tap does. An early version stepped up to a tree when the fingers spread far enough, which felt like the app choosing for you **(Owner)**.
- **What a finger moves follows Apple's "Designing Fluid Interfaces"** (WWDC 2018): it stays under the finger, gives a little past an edge, glides on after a flick, and can be caught at any moment. Nothing bounces.
- In a full forest, seeds and seedlings are drawn larger than life. At true scale nobody could find them.
- The phone comes first. The buttons people use most sit below the picture, within reach of a thumb. **(Owner: mobile first)**

## Trees

![The five trees in their habitats, after 40 workouts](habitats.jpg)

| Tree | Look | Scenery |
|---|---|---|
| Giant sequoia | Modeled on General Sherman: rust-red trunk, bare lower half, dead top, fire scar | Granite peaks above a lake in the Sierra Nevada, between older sequoias |
| Rainforest tree | Vines, blossom, spreading roots | A misty Amazon valley with a waterfall, a river and hanging vines |
| Oak | Acorn, lobed leaves, heavy limbs, wide crown | English parkland with old oaks, bluebells and a stone wall |
| Cypress | Tall, narrow Italian cypress | The Aegean coast: limestone, olives and a white village above the sea |
| Banyan | Low and wide, with roots that drop from the branches and become new trunks | A lake in India's monsoon forest, with an old pavilion and an elephant |

- Each tree has its own landscape. The first version drew two and changed the colors, so sequoia looked like the rainforest and cypress like the banyan. **(Owner)**
- **Trees stand where they grow wild. (Owner)** The cypress was in Tuscany, where people planted it, and the banyan beside rice fields.
- Each seed is its own: a sequoia cone, a kapok pod, an acorn, a cypress cone, banyan figs. **(Owner asked for prettier, smaller ones)**
- The banyan is for people who want no end point. After 80 workouts, every one still spreads it a little further, and it never has to be planted. **(Owner asked for it)**
- People choose from these, and can switch without losing progress. **(Owner)**
- The inspiration is the Amazon and Narnia-like woods, without copying anything from the books or films. **(Owner)**
- Trees are drawn in code on a canvas, not stored as images. That allows a little growth with every workout, any leaf health, and any light, with no drawing library to load.
- The same code exports still pictures for the widget and the watch.

### Color

- **Autumn** has a cool blue sky behind red and gold leaves. The first version was orange all over, which made a healthy tree look like it was dying. **(Owner)**
- **Wilting** is grey-green, never brown or orange, so it can't be mistaken for autumn.
- Sequoia, cypress and banyan stay green in autumn, as they do in life.
- The app's own colors are a dark forest green, cream text, sun yellow for growth, and leaf green for leaves. Settings are planks on a wooden signpost.
- **The landing page shows, and asks for nothing. (Owner)** One tree grows by itself, slowly, then the other kinds appear fully grown. A forest and cheers follow. It can be paused, and nobody has to drag a slider to see what the app does. Invited people see it before they join.
- Type is Young Serif for headings and Figtree for everything else.

## What grows, and what fills out

Growth and leaves are separate on purpose. A hard week for one shouldn't undo the other.

- **Workouts grow the tree.** It never shrinks for missed workouts. The first idea was a tree that grows and shrinks, but losing months of progress to one bad week makes people quit.
- **Each person chooses what fills out the leaves:** water, steps, weight loss, several of them, or nothing. **(Owner)**
- **Everyone starts lush,** even before any progress. **(Owner)** Extra progress shows as fuller leaves and more flowers.
- Water and steps can only add leaves. Five good days in seven earn everything, so nobody has to be perfect.
- Weight uses a 7-day average, and losing faster than a safe pace earns nothing extra.
- With several goals, each adds its own leaves. An average would thin the tree of someone who takes on one more goal, which is the opposite of inviting. The cost is that full leaves come sooner with more goals, which is fine, because nobody is compared by leaves.

## Reasons to come back

- **Animals:** each stage brings a visitor: butterflies, a rabbit, a songbird, a squirrel, a baby deer, then an owl. **(Owner asked for animals)** They never leave or look sad. In an early prototype they left when health dropped. In the app that could mean losing a deer for gaining a pound, so it was removed.
- **Touch an animal and it runs off,** then wanders back. **(Owner)** Those with wings fly up, and one on a vine swings harder. It is only for fun: nothing is counted or saved, and it always comes back. That tap does nothing else, so it never opens a tree by mistake.
- **Animals of their own:** two more live by only one kind of tree. The first comes with the sapling (14 workouts) and the star with the young tree (28), early enough to look forward to. **(Owner asked for these, and for Bigfoot, monkeys and tigers)**

  | Tree | First | Star |
  |---|---|---|
  | Giant sequoia | Bear cub, at the picnic | Bigfoot, who waves |
  | Rainforest tree | Monkey | Jaguar, because tigers don't live in the Amazon |
  | Oak | Badger | Small dragon |
  | Cypress | Wild goat | Winged horse |
  | Banyan | Grey langur monkey | Tiger |

- **A clearing that fills up:** nearly every workout up to the sapling adds something around the tree: a path, a birdhouse, a pond, a campfire, fairy lights. **(Owner asked for more pull in the first weeks)** Stages alone come at workouts 2, 6 and 14, which left most early workouts with nothing to show. The two that glow at night come early, because they change the scene most.
- **A first gift within a minute:** a newcomer unwraps a watering can right after choosing a tree, before any workout. Until then the first reward was a whole workout away.
- **Discoveries after the sapling:** a door in the trunk, a kite, a window with someone home, up to a cloud shaped like a whale. They come every one to two weeks at three workouts a week, and live in the tree and the sky, so the clearing doesn't get more crowded.
- **Small guests:** half a day's water or steps brings a ladybug, snail, dragonfly or hedgehog for the day. Half, so it arrives while the day is still going. It stays if you also work out, and it is only ever for today, so there is no collection to fall behind on.
- **A surprise to look forward to:** a wrapped present says how many workouts until something new arrives, but never what. **(Owner)** An early version showed an outline of the next gift, which gave it away. My tree previews the tree at any size, but not the gifts or animals still to come.
- **A hint for the curious:** tapping your tree gets a line such as "The grass keeps rustling", which teases what is next without naming it. **(Owner)** Each tap says something else. A friend's bigger tree leaves out gifts you haven't had, so visiting doesn't spoil them.
- **Seeing what changed:** opening the app after workouts have synced plays them one by one, from the tree you last saw to today's, then lists what arrived. **(Owner)** The list waits until the end, so it doesn't spoil the surprises, and it takes the vine's place above the logging buttons, so the next workout stays the first thing within reach.
- **Every day looks different:** each workout adds one flower to the meadow, so even one between gifts leaves something. The newest glows. Water or steps bring that day's guest. **(Owner asked for small, distinct daily changes)**
- **Welcome back:** after a week without workouts, the next one brings your animals walking up to greet you. The time after a lapse is when people most often give up.
- **The real time of day:** pink morning, clear midday, golden afternoon, red evening, and night with stars and fireflies. **(Owner)**
- **Rare surprises:** a fox, a rainbow or shooting stars, about one day in six. They depend only on the date, so the whole family sees the same one, and nobody can earn or lose it.
- **Planting:** a fully grown tree can stand in the forest for good while a new seed starts, so finishing is never the end.
- **Memories:** each lantern on your own tree holds a week of workouts. "Seed to today" plays the tree's life and makes a clip to share.

### Weeks, not streaks

A streak turns one missed day into a loss, so there are none. **(Owner)** Instead, weeks grow along a vine:

- A leaf for any workout, and a flower for reaching the weekly target.
- A quiet week is a small bud. It is never red, crossed out or mentioned.
- The total, such as "6 weeks growing", can only go up.
- Newcomers see four weeks of vine from the first day, so there is room to grow into.

## Logging

| Habit | How | Reward |
|---|---|---|
| Workout | Pick a kind, set the minutes, flick a ball of sunlight at your tree | Sun sparks |
| Water | One tap per glass, no form | Rain |
| Steps | Type the day's total | Rain |
| Weigh-in | Starts at your last weight, so it takes a tap or two | Rain |
| Calories | A plain form behind the acorn, because they never change the tree | None |

- Tapping the ball or pressing Enter does the same as flicking it, so nobody needs the gesture.
- The last workout is remembered, so repeating it is one flick.
- The sheet leaves the tree in view, because watching it react is the point.
- A workout that arrives through Apple Health gets the same sun sparks as one that was flicked.

## Motion and accessibility

- Everything that moves runs at 30 frames a second, and only while it is on screen, to save battery.
- With "reduce motion" on, the scene stands still and the tree changes at once.
- Pictures have text descriptions, and lanterns are real buttons with names.

## Notifications

Proposed by Claude and approved by the owner on 2027-01-01. Everything is off until someone turns it on, in setup or under Settings, Reminders.

- **"Your tree grew"** arrives when a workout syncs while the app is closed. It doesn't say what changed, so opening the app is still the surprise.
- **Reminders come when someone said they like to move,** with one of the tree's own hints. None comes on a day that already has a workout.
- **They give up politely.** After four without opening the app or working out, they stop. Nothing is ever said about it.

## Cheering each other on

- One tap on a friend sends hearts to their tree. They see "Maya cheered for you" the next time they open the app. **(Owner asked for it)**
- **No text, so nothing to moderate or agonize over,** and it takes a second.
- **Not tied to a workout.** Cheering for a workout would also show who hadn't done one, and would leave out the people who need it most.
- **No counts, rankings or reminders to cheer.** Only the person cheered sees it, so nobody can compare.
- There is no notification for cheers yet. That would need push messages from the server.

## Data

The data matters more than the pictures. **(Owner)**

- **Logs are the truth.** Growth and leaves are worked out from the logs every time. No totals are stored, so late syncs and corrections always come out right. Planting stores only a date and a kind of tree.
- **Totals, not deltas.** Water, steps and calories are saved as the day's total, so sending one twice does no harm.
- **Checked at every edge.** Requests are validated, stored settings are validated again when read, and the newer tables reject bad dates, kinds and amounts. Damaged settings cause an error instead of a wrong score.
- **No zod for now.** The hand-written checks already cover every request, with messages written for Shortcuts. Reconsider if the number of input types grows a lot.
- **One definition of the forest response,** shared by the API and the app.

### Privacy

- Friends see your name, tree, season, workout count and planted trees.
- They see your leaves only if you share them, because leaves hint at your goal.
- They never see weight, water, steps, calories, goals or workout details.
- A cheer shows your name to the one person you sent it to, for two days.

### Progress and pictures are separate

- **What someone has earned is worked out apart from how it looks. (Owner)** Rules can then be tested without a screen, and a landscape or animal can be redrawn without any risk to someone's progress.
- **Each habitat stands alone. (Owner)** One can be reworked, or handed to someone else, without touching the other four.

## Considered and left out

- **EZ-Tree, for 3D trees.** Smooth growth would take extra work, and the flat style suits a small screen.
- **Rive or Lottie.** They need an animator to make the art.

## Still to prove

- Smooth animation, battery use, the flick and sharing a clip on a real iPhone. So far they have only been tried in a desktop browser at phone size.
- Whether the full clearing feels cozy or crowded on a small phone.
- Whether the discoveries between the sapling (14 workouts) and the full tree (80) come often enough.
- Whether one surprise in six days feels rare enough.
- Whether a week is the right wait before "welcome back".

Tasks are tracked in `TODO.md`.
