# Checks

Two small checks run on every push and pull request (`.github/workflows/check.yml`).

| Check | Run it | What fails it |
|---|---|---|
| Stories | `node tools/check/stories.js` | A found story in `prototypes/sitting/history.js` with no source (`src`), an empty field, an unknown field, a duplicate id or title, or a theme, era, event or place the game doesn't know. Also fails if `game.js`, `history.js` or `gen.js` won't load, if 200 seeded Surveys can't walk from Halsey to the bridge, or if any page script doesn't parse. No dependencies, just Node. |
| Game loads | `node tools/check/game-loads.js` | Opens `sitting.html`, `survey.html`, `collision.html` and `guide.html` in headless Chromium and fails on any script error, console error or missing local file. Needs Playwright (`playwright` or `playwright-core`); set `CHROME_PATH` if Playwright has no browser of its own. |

The stories check is only about shape: that each story names its sources. Whether the sources say what the story says is still checked by hand (notes in `docs/nebraska-stories.md`).
