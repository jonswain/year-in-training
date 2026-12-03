---
name: year-video
description: Make someone's animated year-in-training video from a Strava export or intervals.icu. Use when they ask for a year video, year in review, training recap or wrapped, or want to change one made here.
---

# Make a year-in-training video

You run the commands and ask the questions. The person supplies their data and the facts only they know. Run everything from the repo root.

## Privacy

- In a Strava export, open only `activities.csv` and `activities/`. The rest holds messages, contacts and logins: don't list, read or copy it.
- Never ask for an API key in the chat, and never open or print `.env`. They type the key into the file themselves.
- Everything personal stays in `people/<name>/`, which git ignores. Don't commit it, upload it or send it to any service.
- Tell them once, at the start: you will read their activity names, dates and stats to do this. If they'd rather you didn't, the README shows how to run the commands without you.

## 1. Set up

Check `uv --version` and `node --version` (18 or newer). If either is missing, offer to install it: https://docs.astral.sh/uv/ and https://nodejs.org.

Ask for a short name for the folder, which year, their home city, and where their training is recorded. Then choose the source:

| They use | Source |
|---|---|
| Strava, or a mix of apps that all reach Strava | Strava export |
| intervals.icu, fed directly by Garmin, Wahoo, Coros etc. | intervals.icu |
| intervals.icu, fed by Strava | Strava export. Strava doesn't let intervals.icu pass activities on |
| Garmin only | Either: connect Garmin to a free intervals.icu account and import the history, or use Strava |

`uv run year-video new <name> --source strava|intervals --year <year>`

**Strava:** on the website, Settings > My Account > Download or Delete Your Account > Get Started > Request Your Archive. This is only the download; they must not press the delete button further down. The email can take a few hours. They unzip it, and either copy `activities.csv` and the `activities` folder into `people/<name>/strava/` or give you the path for `strava_folder`. `activities.csv` alone works, without maps, and needs `[[trips]]` for time abroad.

**intervals.icu:** they copy `.env.example` to `people/<name>/.env` and fill it in, then you run `uv run year-video fetch <name>`.

Set `[home]` in `people/<name>/config.toml`. The comments there explain every setting.

## 2. Check, then ask

`uv run year-video check <name>`

Ask about what it finds, in one short batch, skipping anything that doesn't apply:

- sessions that overlap, look too long or look too fast: real, or drop or fix them?
- types it doesn't recognise, and sports with many missing distances
- time away that the data doesn't show
- races: which, and the placings and times they want shown
- up to three best times
- better names for the highest points and biggest day
- anything to leave out, and what the title should say (captions say "I" and "my", so "My year in training" reads best)

Put the answers in `config.toml`. Never invent or look up a result, and never guess a placing: leave it out if they don't know. Don't comment on injuries, gaps, weight or selection. A quiet month may have a reason.

Maps of runs and rides can show where someone lives. Only add `[home_turf]` for those if they ask, and say why it is off.

## 3. Build and look

```
uv run year-video build <name>
uv run year-video stills <name>
```

`build` lists the scenes and why any were left out. The first `stills` installs the video tools, which takes a few minutes.

Open **every** picture in `people/<name>/video/stills/`. Look for text that is cut off or overlapping, odd place or session names, private details in titles, and numbers that don't match `check`. Fix the settings first. Change the code only if the layout itself is wrong.

Then show them the stills and ask what to change. `[scenes]` leaves scenes out or reorders them. To redraw some: `uv run year-video stills <name> races finale`.

## 4. Render

Once they're happy: `uv run year-video render <name> full` (a few minutes; run it in the background). Without `full` it also makes a clip and a GIF of every scene.

Give them the path to `people/<name>/video/full.mp4`. It is 1080x1920 and silent. Scenes change on a 120 bpm beat, so they can add a 120 bpm track in Instagram or any editor.
