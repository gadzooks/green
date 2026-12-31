# Engine: settings and game rules

The root `CLAUDE.md` still applies. The numbers are in `src/config.ts`.

## Settings

All editable in the PWA. First run asks for the ones marked required.

| Setting | Default |
|---|---|
| `tree` (`sequoia`, `rainforest`, `oak`, `cypress`, `banyan`) | `sequoia` |
| `season` (`home`, `golden`, `winter`) | `home` |
| `calorieTarget` (kcal/day) | none, optional |
| `calorieTolerancePct` | 10 |
| `weeklyWorkoutTarget` | 3 |
| `minWorkoutMinutes` | 20 |
| `leafGoals` (any of `weight`, `water`, `steps`) | none |
| `goalWeight` | none, only for `weight` |
| `waterTargetMl` | 2000 |
| `stepTarget` | 8000 |
| `units` (`lb` or `kg`) | `lb` |
| `weekStartsOn` | Monday |
| `timezone` (IANA) | from browser, required |

- `leafGoals` replaced a single `leafGoal`, which `validate.ts` still reads from old settings and old apps. Settings from before both get `weight` if they have a goal weight, otherwise no goal.
- Stored settings are JSON, so `store.ts` runs the same checks on the way out as `validate.ts` does on the way in. Damaged settings fail loudly.
- `goalWeight` is stored in kg as `goalWeightKg`. `weekStartsOn` is stored as 0 (Sunday) to 6.
- Settings are versioned by `effectiveFrom` date. Changing a target today must not rescore past days.
- Current weight is a dated log entry, not a setting. "Current" means the latest entry. Store kg and convert for display.
- Show a non-blocking warning for a calorie target below 1,200, suggesting a check with a clinician. Keep the threshold in one constant.

## Game rules

Changed 2026-12-30 at the owner's request: growth is workouts only. Changed again the same day: leaf health follows the person's `leafGoals`, because not everyone is losing weight.

`packages/engine` exports pure functions: `computeTree(settingsVersions, logs, now)` for clients, and `computeProgress` for the PWA. Recompute from the logs every time and do not store running totals. This makes late syncs and corrections safe.

**Growth** is the number of workouts that count.
- At most one a day, of at least `minWorkoutMinutes`.
- Beyond `weeklyWorkoutTarget + 2` days in a week they don't count, so overtraining earns nothing.
- It falls only if a log is corrected or deleted. Missed workouts cost nothing.

**Leaf health** (25 to 100) depends on `leafGoals`. Everyone starts at 75 or above, and `leavesFor` in `packages/art` draws 75 as a lush tree.
- No goal: always 100.
- Several goals: each adds or removes its own points from 75, and the sum stays within 25 to 100. Never average them, because then following another goal would thin the leaves.
- `water` and `steps`: 75, plus up to 25 for the last 7 days. Five full days earn all of it, and part of a day earns part. Missed days take nothing away.
- `weight`: as below.

**With the weight goal**, it shows weight now, compared with the first weigh-in and `goalWeightKg`.
- It uses the average of the week up to the latest weigh-in, because daily weight is noisy.
- 75 at the starting weight, 100 at the goal. It is also 75 before the first weigh-in.
- Loss faster than 1% of the starting weight per week earns nothing extra. Going below the goal earns nothing extra.
- Each 1% above the starting weight costs 10. Someone already at their goal starts at 100.
- It has no memory, so it always recovers. The tree never dies.

**Planting:** a fully grown tree can be planted for good. `plantings.through` is the date of its last workout, and growth counts only later ones. It stays computed from the logs, so a late sync reaches the tree that was growing then.

**Resting:** after 7 days without a workout, `computeProgress` says `resting`, and the next workout is a `welcomeBack`. It costs nothing, and the app never mentions missed days.

**Gifts** fill the clearing around a young tree: `CONFIG.gifts` lists one for nearly every workout up to the sapling, because stages alone leave long gaps in the first weeks. Later ones come at most 6 workouts apart until the full tree, and live in the tree, the sky or on earlier gifts, because the ground is full. The two that glow, the campfire and the fairy lights, come early (workouts 3 and 5). They follow growth, so nothing is stored, and a planted tree's successor starts with only the watering can. That one is there at 0 workouts, as a newcomer's first reward: after first-run setup it waits wrapped until they tap it. `untilReward` says how many workouts until something new, never what. The goals behind the acorn show a wrapped present, and My tree previews only the tree, so rewards stay a surprise (owner's decision). Tapping your own tree gives a hint (`hints.ts`) that teases what is next and never names it; a test checks that. A friend's tree up close shows only gifts you already have, for the same reason.

**Weeks** replace streaks (owner's decision, 2026-12-30). `computeProgress` returns the last 8 `weeks`, `activeWeeks` ever and workouts this `month`. A quiet week is only a bud, and `activeWeeks` never falls or starts over. Never build a count that resets.

**Animals** arrive with stages and never leave. Every tree gets the same six, one per stage, and two that no other kind has, at stages 3 and 4 (owner, 2026-12-30). `animals.ts` in the engine decides who arrives and when. They don't react to leaf health, so nobody loses one by gaining weight.

**Surprises:** `surpriseOn(date)` picks about one day in six for a fox, or a rainbow by day and shooting stars by night. It depends only on the date, so the whole family sees the same one and it can't become a streak.

**Guests:** half a day's target of water or steps brings a small visitor for that day (`guestOn`), so days without a workout have something too. It works for every leaf goal, a workout doesn't send it away, and the date picks which one comes, so there is nothing to collect. Only `/v1/progress` returns it, never the forest, because it hints at someone's logs.

**Calories** are optional records. They are labeled against the target but never change the tree.

The tree starts on the date of the first settings version. Earlier workouts are kept but don't count. Days end in the user's timezone.

**Stage by workouts:** 0 seed (0), 1 sprout (2), 2 seedling (6), 3 sapling (14), 4 young (28), 5 mature (50), 6 full giant (80). The last three are named after the tree. A banyan (`ENDLESS_TREE`) stays at stage 6 but keeps spreading with every workout: `sizeFor` goes on from 1 toward 2. It can still be planted. The widget and watch show its picture at 80.

**Condition by leaf health:** flourishing (90+), thriving (70-89), thirsty (45-69), wilting (below 45).

Keep these numbers in one config object, since they will need tuning.

### Required test fixture

Weight goal of 90 kg, 3 workouts a week, starting on a Monday. Workouts on days 1, 3 and 10. Weigh-ins of 100, 99 and 98 kg on days 1, 8 and 15:

| Day | Growth | Leaf health |
|---|---|---|
| 1 | 1 | 75 |
| 3 | 2 | 75 |
| 8 | 2 | 78 |
| 10 | 3 | 78 |
| 15 | 3 | 80 |

Result: sprout, thriving.

Also test: DST changes, day boundaries by timezone, a settings change mid-history, re-ingesting the same data, and late syncs.
