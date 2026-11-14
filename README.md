# MEP

List of current MEPs filterable by country, committee, delegation, party...

It's a mix of various sources, the European Parliament Website, parltrack, euhubnews and some others.

And a bunch of manual data fixing, like adding the gender.

# download the result

all the votes:
https://mepwatch.eu/9/data/item_rollcall.csv

a specific vote:
https://mepwatch.eu/9/cards/167531.csv

more info about the meps:
https://mepwatch.eu/9/data/meps.csv


## How to update

* `npm start` to fetch and update the data, then rebuild the site
* `npm run data` (or `./data.js`) to fetch and update data only
* `npm run site` (or `./site.js`) to rebuild web resources only — `html`, the css and the js bundles. The date the page shows is the data date: it is read from `data/updated.txt`, written by the data run.
* `./data.js <task>` / `./site.js <task>` to run a single step; each script lists its tasks when given an unknown one

Both entry points are executable, so `./data.js` and `./site.js` are enough.

## Helpers

For metadata updates and data inspection

* `node script/eugroup.js` — update `data/eugroup.json` from `data/eugroup.json` and download logos and icons to `img/group`
* `node script/update-committees.js` — update `data/comittees.json` from eu website
* `node script/update-delegations.js` — update `data/delegations.json` from eu website
* `node script/constituencies.js` — extract constituencies data to `data/mep_regions.csv` and `data/regions.csv`
* `node script/csv2json.js data/meps.csv > meps.json` — convert `data/meps.csv` to json
