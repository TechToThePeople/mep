#!/usr/bin/env node
"use strict";

// Extended MEP data from the European Parliament Open Data API.
//   https://data.europarl.europa.eu/en/developer-corner/opendata-api
//
// Two things are fetched, each as cheaply as the API allows:
//
// 1. Genders for all current MEPs. The list endpoints return a thin record (no
//    gender) but accept a gender filter, so two paginated sweeps cover everyone.
// 2. Committees and delegations for the MEPs parltrack does not have (they come
//    from the EP incoming list). Memberships are only on the per-MEP endpoint,
//    so this is one request per incoming MEP instead of one per 720. Body ids
//    are resolved to abbreviations with one bulk sweep, and the abbreviations to
//    full names with the local data/committees.json + data/delegations.json.
//
// Writes data/opendata.json:
//   { "genders": { "<epid>": "F" | "M" },
//     "members": { "<epid>": { "committees": [...], "delegations": [...] } } }
// where each membership is { abbr, name, role, start }.

const fs = require("fs");
const path = require("path");
const fetch = require("node-fetch");

const API = "https://data.europarl.europa.eu/api/v2";
const DEST = path.resolve(__dirname, "../data/opendata.json");
const PAGE = 100;
const DELAY = 250; // the API rate-limits bursts; stay well under it
const USER_AGENT = "mep-list-1.0.0 (+https://mep.techtothepeople.org)";

// Values of the human-sex authority table. NAP/NKN/NST mean unknown, not a sex.
const SEXES = { FEMALE: "F", MALE: "M" };

// membershipClassification values that the site shows as committees/delegations
const COMMITTEES = [
	"def/ep-entities/COMMITTEE_PARLIAMENTARY_STANDING",
	"def/ep-entities/COMMITTEE_PARLIAMENTARY_SUB",
];
const DELEGATIONS = [
	"def/ep-entities/DELEGATION_PARLIAMENTARY",
	"def/ep-entities/DELEGATION_PARLIAMENTARY_ASSEMBLY",
	"def/ep-entities/DELEGATION_JOINT_COMMITTEE",
];
const ROLES = {
	"def/ep-roles/MEMBER": "Member",
	"def/ep-roles/MEMBER_SUBSTITUTE": "Substitute",
};

// abbreviation -> full name, for both committees and delegations
const NAMES = Object.assign({}, require("../data/committees.json"), require("../data/delegations.json"));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const toGenderMap = function(lists) {
	const map = {};
	Object.entries(lists).forEach(function([gender, ids]) {
		if (!SEXES[gender]) return;
		ids.forEach(function(id) { map[id] = SEXES[gender]; });
	});
	return map;
};

const get = async function(url, attempt) {
	attempt = attempt || 1;
	const res = await fetch(url, { headers: { Accept: "application/ld+json", "User-Agent": USER_AGENT } });
	await sleep(DELAY);
	if (res.status === 429 && attempt <= 3) {
		console.log("[openData] rate limited, retrying (%d)", attempt);
		await sleep(2000 * attempt);
		return get(url, attempt + 1);
	}
	if (res.status === 204) return null; // empty result
	if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
	return res.json();
};

const collectGenders = async function() {
	const lists = {};
	for (const gender of Object.keys(SEXES)) {
		const ids = [];
		for (let offset = 0; ; offset += PAGE) {
			const body = await get(API + "/meps/show-current?gender=" + gender +
				"&limit=" + PAGE + "&offset=" + offset + "&format=application/ld+json");
			const page = (body && body.data) || [];
			page.forEach(function(p) { ids.push(p.identifier); });
			if (page.length < PAGE) break;
		}
		lists[gender] = ids;
		console.log("[openData] %s: %d MEPs", gender, ids.length);
	}
	return lists;
};

// body id -> { abbr, name } for bodies the bulk sweep does not cover
const collectBodyName = async function(id, cache) {
	if (cache[id]) return cache[id];
	const body = await get(API + "/corporate-bodies/" + id.replace(/^org\//, "") + "?format=application/ld+json");
	const org = (body && body.data && body.data[0]) || {};
	const abbr = org.label || id;
	cache[id] = {
		abbr,
		name: NAMES[abbr] || (org.altLabel && org.altLabel.en) || abbr,
	};
	return cache[id];
};

// body id -> { abbr, name }, for every body currently in use
const collectBodies = async function() {
	const bodies = {};
	for (let offset = 0; ; offset += PAGE) {
		const body = await get(API + "/corporate-bodies/show-current?limit=" + PAGE +
			"&offset=" + offset + "&format=application/ld+json");
		const page = (body && body.data) || [];
		page.forEach(function(b) { bodies[b.id] = { abbr: b.label, name: NAMES[b.label] || b.label }; });
		if (page.length < PAGE) break;
	}
	console.log("[openData] %d bodies", Object.keys(bodies).length);
	return bodies;
};

// MEPs the parltrack dump is missing: everyone in the EP incoming list who is
// still a current MEP (data/mepid.json is the EP full list).
const missingIds = function() {
	const incoming = Object.values(require("../data/inout.json"))
		.filter(function(r) { return r.file === "incoming"; })
		.map(function(r) { return r.id.toString(); });
	const current = new Set(require("../data/mepid.json").map(function(m) { return m.id.toString(); }));
	return incoming.filter(function(id) { return current.has(id); });
};

const collectMembers = async function(ids, bodies) {
	const members = {};
	for (const id of ids) {
		const body = await get(API + "/meps/" + id + "?format=application/ld+json");
		const person = body && body.data && body.data[0];
		if (!person) {
			console.log("[openData] no open data for MEP %s", id);
			continue;
		}
		const lists = { committees: [], delegations: [] };
		for (const m of person.hasMembership || []) {
			// only current memberships; the site shows what is active today
			if (m.memberDuring && m.memberDuring.endDate) continue;
			let target = null;
			if (COMMITTEES.includes(m.membershipClassification)) target = lists.committees;
			if (DELEGATIONS.includes(m.membershipClassification)) target = lists.delegations;
			if (!target) continue;
			const org = bodies[m.organization] || await collectBodyName(m.organization, bodies);
			target.push({
				abbr: org.abbr,
				name: org.name,
				role: ROLES[m.role] || "Member",
				start: (m.memberDuring && m.memberDuring.startDate) || "",
			});
		}
		members[id] = lists;
		console.log("[openData] %s: %d committees, %d delegations",
			id, lists.committees.length, lists.delegations.length);
	}
	return members;
};

const main = module.exports = async function main(fn) {
	let data;
	try {
		const genders = toGenderMap(await collectGenders());
		const bodies = await collectBodies();
		const members = await collectMembers(missingIds(), bodies);
		data = { genders, members };
	} catch (err) {
		console.error("[openData] " + err.message);
		return fn(err);
	}

	fs.writeFileSync(DEST, JSON.stringify(data, null, "\t") + "\n");
	console.log("[openData] saved %d genders and %d member records to %s",
		Object.keys(data.genders).length, Object.keys(data.members).length, DEST);
	fn(null, data);
};

main.toGenderMap = toGenderMap;

if (require.main === module) main(function(err) { if (err) throw err; });
