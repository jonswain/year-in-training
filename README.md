# Year in training

Turn a year of training into an animated vertical video, for any sport. It reads a Strava export or intervals.icu, and everything is made on your own computer.

![Scenes from a made-up athlete's video](docs/scenes.jpg)

*This athlete is made up.*

## Make yours with Claude

You need [Claude Code](https://claude.com/claude-code), [uv](https://docs.astral.sh/uv/) and [Node.js](https://nodejs.org) 18 or newer. Claude can help install the last two.

1. Get your data. The Strava email can take a few hours, so start here.
   - **Strava:** on the website, Settings > My Account > Download or Delete Your Account > Get Started > **Request Your Archive**. This doesn't delete anything; ignore the delete button below it. Unzip the file when it arrives.
   - **intervals.icu:** use this if your watch syncs to it directly. Activities that reached it from Strava can't be downloaded. Your API key is under Settings > Developer Settings.
2. Download this repo (`git clone https://github.com/jonswain/year-in-training.git`, or Code > Download ZIP), open Claude Code in its folder, and say **"make my year video"**.

Tell Claude how your year went in a few sentences and it will build that into the video, with its own captions and even scenes made just for you. It can also use anything else you have: a link to your race results, photos of erg screens, screenshots, a training log or rough notes. Paste them into the chat, or put them in `people/<your name>/extras/`. It shows you what it found before using it.

It can use your club or favourite colours too, and shows how much faster you got if your pace clearly improved. With a Strava export it also looks at the years before: your streak carries over from last year, your totals show what went up on last year, and a lifetime scene shows every year since you joined. The video is about two minutes long. The tool picks the scenes that stand out most for you, and Claude agrees the running order with you before rendering.

Claude asks about races, best times and anything odd in the data, shows you a picture of each scene, then renders the video. Other coding agents can follow `AGENTS.md`.

## Make yours without Claude

```
uv run year-video new sam --source strava     # or --source intervals
```

Put `activities.csv` and the `activities` folder in `people/sam/strava/`. For intervals.icu, copy `.env.example` to `people/sam/.env`, fill it in, and run `uv run year-video fetch sam`. Set your home city in `people/sam/config.toml`, then:

```
uv run year-video check sam      # totals, and anything that looks wrong
uv run year-video build sam      # work out the numbers and choose the scenes
uv run year-video stills sam     # one picture per scene
uv run year-video render sam full
```

The video is `people/sam/video/full.mp4`: 1080x1920 and silent, with cuts on a 120 bpm beat so you can add music. Leave out `full` to get a clip and a GIF of every scene too. `config.toml` is where you add races, best times, trips, corrections and colours, or choose scenes. A small link to this page sits at the bottom of the video; `watermark = false` removes it.

To try it with no data: `uv run year-video demo test`, then `uv run year-video render test full`.

## Head-to-head

Once two people are set up for the same year, they can have a contest: about a minute, with a running score, and what they did together at the end.

```
uv run year-video duel sam alex               # makes people/sam-v-alex/ and lists the rounds and the score
uv run year-video stills sam-v-alex
uv run year-video render sam-v-alex full
```

With Claude, say **"make a head-to-head of Sam and Alex"** and tell it how you know each other. It can add silly rounds of its own, such as who capsized more or who wrote more words on Strava. Without it, add them in `people/sam-v-alex/config.toml`. Make sure you're both happy with it before either of you posts it.

## Privacy

- Your data, settings and videos stay in `people/`, which git ignores. The only service the tool contacts with your details is intervals.icu, if you use it. The first run also downloads the software it needs.
- **If you use Claude, Claude reads your activity names, dates and stats, and anything extra you give it.** The commands above don't involve it.
- From a Strava export, only `activities.csv` and `activities/` are read, not your messages or contacts.
- Maps of runs and rides are off unless you turn them on, because they can show where you live. The first and last 500 m are cut off.
- Session titles can appear on screen. Check the stills before you post.

## Licence

The code here is [MIT](LICENSE). The video is drawn with [Remotion](https://www.remotion.dev), which has [its own licence](https://www.remotion.dev/license): free for individuals and small teams, paid for larger companies.

Not connected to Strava, Garmin or intervals.icu.
