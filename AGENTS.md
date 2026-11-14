# AGENTS.md

Static site + data pipeline publishing the list and voting records of the Members of the European Parliament (mep.techtothepeople.org).

## Layout

- `script/*.js` — the data pipeline: scrape parltrack/Wikidata into `data/meps.json`.
- `script/*.test.js` — pipeline tests. They sit next to the code they cover.
- `src/index.html`, `src/js/`, `src/css/` — site sources, templated by gulp into `build/`.
- `build/` — generated output, never edit by hand. Only `build/js/all.js` is tracked.
- `lib/` — download and Wikidata helpers shared by `script/` and `gulpfile.js`.
- `list.js`, `wall.html` — the two front-end entry points (list table, wall view).

## Commands

- `npm test` — `node --test`, runs in about 150ms. Run after any `script/` change. Also runs on commit via `.githooks/pre-commit` (`core.hooksPath` is set).
- `npm start` — full pipeline: download, decompress, transform, build html. Needs network and takes minutes.
- `npx gulp build` — css + js only, no network.
- `npx gulp <task>` — single pipeline step, e.g. `transform`, `html`, `genderify`.

## Conventions

- CommonJS (`require`), `"use strict"` at the top of each `script/` file.
- No linter or formatter is installed. Match the file you are editing; indentation varies between files (tabs in `gulpfile.js`, mixed in `script/`).
- `data/mirror/`, `xml/` and `data/meps.json` are large generated inputs, gitignored. Regenerate them with gulp rather than editing.
