# Apple Health sync with a Shortcut

The iPhone app does this by itself (`iphone.md`). Use a Shortcut only without the app.

An iOS Shortcut sends the last 7 days of calories and workouts to FitGrove. Sending the same days again is safe.

**Status:** the server side is tested. The steps on the iPhone are not confirmed yet, and action names can differ between iOS versions.

## Before you start

- In Garmin Connect, turn on sharing with Apple Health.
- In your food logger, turn on writing dietary energy to Apple Health.
- Have your **write** token ready. It will be stored inside the Shortcut, so never share the Shortcut.

## Check first: workouts

What Shortcuts reveals about a workout depends on the iOS version, so check before building the rest.

1. Create a Shortcut with an action that finds workouts, limited to the last 7 days.
2. Add **Show Result** with each workout's start date and duration, then run it.
3. Note whether both appear, and how the duration is written: `42`, `42:10` or `42 min`.

If either is missing, sync calories only and log workouts in FitGrove.

## Calories

1. **Find Health Samples**: type Dietary Energy, start date in the last 7 days, grouped by day. Turn off Limit and Fill Missing.
2. **Repeat with Each** sample. Inside, add a **Dictionary** with two text values:
   - `date`: the sample's start date, with the custom format `yyyy-MM-dd`
   - `kcal`: the sample's value. Check that it is in kcal and not kJ.
3. After the loop, the **Repeat Results** are the calories list.

## Workouts

Repeat over the workouts in the same way, with:
- `start`: the start date in ISO 8601 format, with the time included
- `minutes`: the duration as a plain number of minutes
- `type`: the workout type

## Water and steps (optional)

Only useful to people who chose water or steps as their leaf goal. Build each like calories, with **Find Health Samples** grouped by day, and two text values per day:
- `date`: `yyyy-MM-dd`
- `amount`: water in milliliters, or the number of steps. Always the day's total.

Send them as `water` and `steps`. A total typed into FitGrove wins over a synced one.

## Send

Add **Get Contents of URL**:
- URL: `https://grow.karwande.workers.dev/v1/ingest/health`
- Method: POST
- Header: `Authorization` with the value `Bearer ` followed by your write token
- Request body: JSON, with `calories` and `workouts` as arrays holding the two Repeat Results

Then add **Show Result** while testing. Success looks like `{"calories":7,"workouts":3}`. An error names the bad field, such as `workouts[0].minutes`. Remove this action once it works.

## Run it automatically

Health data can't be read while the phone is locked, so don't use a fixed time. In the Automation tab, create one that runs when your food logger is **closed**, set to run immediately.

## Good to know

- Calories are records only. Workouts are what grow the tree.
- Calories you type into FitGrove override synced ones for that day.
- A synced workout deleted in FitGrove comes back at the next sync if it is less than 7 days old.
