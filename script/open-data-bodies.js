#!/usr/bin/env node
"use strict";

// Regenerates data/committees.json and data/delegations.json from the EP open
// data API, replacing the html scraping of the committees/delegations pages.
//
// Committees take the short name ("Foreign Affairs"), delegations the official
// one ("Delegation to the ..."), which is what the old scrapers produced.
// Existing entries are kept, so bodies that are no longer current (and cannot
// be named by the API any more) survive.

const fs = require("fs");
const path = require("path");
const { get } = require("../lib/europarl");

const COMMITTEES = path.resolve(__dirname, "../data/committees.json");
const DELEGATIONS = path.resolve(__dirname, "../data/delegations.json");

const COMMITTEE_CLASSES = [
	"def/ep-entities/COMMITTEE_PARLIAMENTARY_STANDING",
	"def/ep-entities/COMMITTEE_PARLIAMENTARY_SUB",
];
const DELEGATION_CLASSES = [
	"def/ep-entities/DELEGATION_PARLIAMENTARY",
	"def/ep-entities/DELEGATION_PARLIAMENTARY_ASSEMBLY",
	"def/ep-entities/DELEGATION_JOINT_COMMITTEE",
];
// COMMITTEE_PARLIAMENTARY_JOINT is a joint committee *procedure* ("LIBE and
// FEMM"), not a delegation, so it is deliberately not mapped.

const readJson = function(file) {
	try {
		return JSON.parse(fs.readFileSync(file));
	} catch (err) {
		throw new Error("cannot read " + file + ": " + err.message);
	}
};

// Committees take the short name ("Foreign Affairs"), delegations the official
// one ("Delegation to the ..."), which is what the old scrapers produced.
const pickName = function(org, isCommittee) {
	const alt = (org.altLabel && org.altLabel.en) || "";
	const pref = (org.prefLabel && org.prefLabel.en) || "";
	return (isCommittee ? alt || pref : pref || alt) || org.label || "";
};

const main = module.exports = async function main(fn) {
	const committees = readJson(COMMITTEES);
	const delegations = readJson(DELEGATIONS);

	const bodies = [];
	for (let offset = 0; ; offset += 100) {
		const body = await get("/corporate-bodies/show-current?limit=100&offset=" + offset +
			"&format=application/ld+json");
		const page = (body && body.data) || [];
		page.forEach(function(b) { bodies.push(b); });
		if (page.length < 100) break;
	}

	let added = 0;
	let changed = 0;
	for (const body of bodies) {
		const classification = body.classification;
		const isCommittee = COMMITTEE_CLASSES.includes(classification);
		if (!isCommittee && !DELEGATION_CLASSES.includes(classification)) continue;

		const detail = await get("/corporate-bodies/" + body.identifier + "?language=en&format=application/ld+json");
		const org = (detail && detail.data && detail.data[0]) || {};
		const name = pickName(org, isCommittee);
		if (!org.label || !name) continue;

		const target = isCommittee ? committees : delegations;
		if (!Object.hasOwn(target, org.label)) {
			console.log("[openData] new %s: %s", isCommittee ? "committee" : "delegation", org.label);
			added++;
		} else if (target[org.label] !== name) {
			console.log("[openData] changed %s: %s\n\t- %s\n\t+ %s", org.label, "", target[org.label], name);
			changed++;
		}
		target[org.label] = name;
	}

	fs.writeFileSync(COMMITTEES, JSON.stringify(committees, null, "\t") + "\n");
	fs.writeFileSync(DELEGATIONS, JSON.stringify(delegations, null, "\t") + "\n");
	console.log("[openData] %d committees, %d delegations (%d new, %d changed)",
		Object.keys(committees).length, Object.keys(delegations).length, added, changed);
	fn(null, { added, changed });
};

if (require.main === module) main(function(err) { if (err) throw err; });

main.pickName = pickName;
