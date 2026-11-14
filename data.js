#!/usr/bin/env node
"use strict";

// Data pipeline: fetch the EP/parltrack sources and rebuild data/meps.json.
//   node data.js           every step below, in order
//   node data.js <task>    one step: download, decompress, inout, mepid,
//                          openData, transform, addLang, alias, stamp, genderify
//                          (bodies refreshes data/committees.json + delegations.json)
//
// The full run ends by writing data/updated.txt, the date the site shows.
// Partial runs deliberately leave it alone.

const { abs, read, write, dispatch } = require("./lib/cli");

const mirrorFiles = {
	"eugroup.json": "https://www.epnewshub.eu/v1/contributor/?type=grouppress&pageSize=50&search-value=&search-type=contributor",
	"seats.json": "https://www.europarl.europa.eu/erpl-public/hemicycle//str/en.json",
	"mepid.xml": "https://www.europarl.europa.eu/meps/en/full-list/xml",
	"incoming.xml": "https://www.europarl.europa.eu/meps/en/incoming-outgoing/incoming/xml",
	"outgoing.xml": "https://www.europarl.europa.eu/meps/en/incoming-outgoing/outgoing/xml",
	"ep_meps_current.json.zst": "https://parltrack.org/dumps/ep_meps.json.zst",
	"epnewshub.json": "https://www.epnewshub.eu/v1/contributor/?type=mep&pageSize=1000&search-value=&search-type=contributor",
};

const tasks = {
	download(cb) {
		const downloader = require("./lib/download");
		const sources = Object.entries(mirrorFiles).map(([file, url]) => ({
			file: abs("data/mirror", file),
			url,
		}));
		downloader(sources, () => cb());
	},

	decompress(cb) {
		require("node-zstandard").decompressFileToFile(
			abs("data/mirror/ep_meps_current.json.zst"),
			abs("data/mirror/ep_meps_current.json"),
			cb
		);
	},

	mepid: (cb) => require("./script/update-meps.js")(cb),
	openData: (cb) => require("./script/open-data.js")(cb),
	bodies: (cb) => require("./script/open-data-bodies.js")(cb),
	inout: (cb) => require("./script/inout.js")(cb),
	transform: (cb) => require("./script/transform.js")(cb),
	addLang: (cb) => require("./script/addLang.js")(cb),
	alias: (cb) => require("./script/aliases.js")(cb),

	// Records when the data was last refreshed, for site.js to stamp on the page.
	stamp(cb) {
		write("data/updated.txt", new Date().toISOString().slice(0, 10) + "\n");
		cb();
	},

	// Rewrites data/meps.json into a CSV of the MEPs whose gender is unknown.
	genderify(cb) {
		let meps;
		try {
			meps = JSON.parse(read("data/meps.json"));
		} catch (err) {
			return cb(new Error(`data/meps.json is not valid JSON: ${err.message}`));
		}
		const rows = meps
			.filter((d) => !d.Gender)
			.map((d) => [d.epid, "", d.first_name, d.last_name].join(","));
		write("data/meps.new.nogender.csv", ["epid,gender,first_name,last_name", ...rows].join("\n"));
		console.log("add the missing genders to " + abs("data/meps.new.nogender.csv"));
		cb();
	},
};

const groups = {
	all: ["download", "decompress", "inout", "mepid", "openData", "transform", "addLang", "alias", "stamp"],
};

dispatch(tasks, groups).catch((err) => {
	console.error(err);
	process.exitCode = 1;
});
