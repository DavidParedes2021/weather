# Weather

A small browser weather app built with Vite and TypeScript. Tests use Vitest.

## Setup

A fresh checkout needs Node 22+ and:

```bash
npm ci
```

No env files are needed.

## Dev server

```bash
npm run dev -- --port <port> --strictPort
```

Serves the app at `http://localhost:<port>/`.

## Layout

- `index.html`: the page shell.
- `src/main.ts`: entry point; renders into `#app`. `#city-input` is a combobox that shows place suggestions in the `#city-suggestions` listbox. `#status` carries a `data-state` of `loading`, `error` or `result`. `#unit-toggle` is the °C/°F toggle; its `data-unit` is `C` or `F`, saved in localStorage under `weather.temperatureUnit`. In a result, the `.result-temp` and `.result-wind` spans start with an `aria-hidden` `.result-icon` SVG. When the weather code is known, a result starts with a `.result-condition` emoji span (`role="img"`, labelled with `aria-label` and `title`). `#assistant` is the Weather Assistant card below `#status`, `hidden` unless a result is shown; its `data-level` is `good`, `fair` or `poor`, and absent when the comfort score is unavailable.
- `src/style.css`: the page stylesheet, plain CSS imported by `main.ts`; light and dark through `prefers-color-scheme`.
- `src/weather.ts`: Open-Meteo city lookup, place suggestions (`suggestPlaces`), and current temperature, wind speed, `weather_code`, humidity, UV index and precipitation probability by city or by coordinates (`getTemperatureAt`) (keyless, no env needed).
- `src/assistant.ts`: comfort score, clothing suggestion and safety tips from the current weather (`getAdvice`), in °C and km/h; no score when an input is missing or out of range.
- `src/conditions.ts`: WMO `weather_code` → condition label and emoji (`getCondition`); unknown or missing codes give `undefined`.
- `src/icons.ts`: decorative inline SVG icons for the result card (`THERMOMETER_ICON`, `WIND_ICON`), sized 1em and drawn in `currentColor`.
- `src/units.ts`: temperature unit formatting (`formatTemperature`) and loading and saving the chosen unit (`loadUnit`, `saveUnit`).
- `src/*.ts`: modules. Tests sit next to them as `src/*.test.ts`.

## Validation

These are the same commands `factory/checks.sh` runs:

```bash
npm ci --prefer-offline --no-audit --no-fund
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build       # tsc --noEmit && vite build
```

## Software factory

`/factory run` builds every open GitHub issue labeled `factory`, one PR per
issue: intake → spec → **human approves the spec** → for each user story:
build → gate → code review → **human approves the story** → final review →
approver → **human merges**. Approvers reply `/approve` or
`/changes <what to change>` on the issue (spec) or the PR (stories). State is in
`factory/jobs/` (gitignored); `factory/bin/job` is its only writer. Checks:
`factory/checks.sh`. Dashboard: `cd factory && python3 -m http.server`, then
open http://localhost:8000/dashboard.html.

Each job works in its own git worktree, a full checkout of the repo at
`.worktrees/<job-id>` (gitignored). A tool run from the repo root that doesn't
read `.gitignore` sees those copies too; exclude `.worktrees/` in its config.
