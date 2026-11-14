# AGENTS.md

Static site + data pipeline publishing the list and voting records of the Members of the European Parliament (mep.techtothepeople.org).

## Layout

- `script/*.js` — pipeline steps: scrape parltrack/Wikidata into `data/meps.json`. Run them via `data.js`.
- `script/*.test.js` — pipeline tests. They sit next to the code they cover.
- `src/index.html`, `src/js/`, `src/css/` — site sources, templated into the root `index.html` by `site.js`.
- `build/` — generated output, never edit by hand. Only `build/js/all.js` is tracked.
- `lib/` — download and Wikidata helpers shared by `script/` and the two entry points; `lib/cli.js` has the task runner (`read`, `write`, `dispatch`).
- `data.js` — the data pipeline entry point. `site.js` — the site build entry point. Both are executable and carry a `#!/usr/bin/env node` shebang, so run them as `./data.js` / `./site.js`.
- `list.js`, `wall.html` — the two front-end entry points (list table, wall view).

## Commands

- `npm test` — `node --test`, runs in about 150ms. Run after any `script/` change. Also runs on commit via `.githooks/pre-commit` (`core.hooksPath` is set).
- `npm start` — data pipeline then site build (`node data.js && node site.js`). The data half needs network and takes minutes.
- `npm run data` — data only. Steps: download, decompress, inout, mepid, transform, addLang, alias, then `stamp`, which writes `data/updated.txt` with the date. Writes `data/`.
- `npm run site` — site only, no network: `html`, `css`, `js`. Writes `index.html` and `build/`. The page date comes from `data/updated.txt`, so it reports when the data was refreshed, not when the site was built.
- `./data.js <task>` / `./site.js <task>` — one step, e.g. `transform`, `html`, `genderify`. Unknown task lists the available ones.
- The build is two plain Node scripts, `data.js` and `site.js`. There is no gulp and no bundler config.

## Conventions

- CommonJS (`require`), `"use strict"` at the top of each `script/` file.
- No linter or formatter is installed. Match the file you are editing; indentation varies between files (tabs in `gulpfile.js`, mixed in `script/`).
- `data/mirror/`, `xml/` and `data/meps.json` are large generated inputs, gitignored. Regenerate them with gulp rather than editing.
