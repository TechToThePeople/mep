"use strict";

const test = require("node:test");
const assert = require("node:assert");

const { with_inout } = require("./transform.js");

const io = {
	id: 999999,
	fullName: "Jane DOE",
	country: "FR",
	leg: 10,
	start: "2026-10-08",
	end: null,
	file: "incoming",
	eugroup: "EPP",
	party: "Les Républicains",
};

const mep = {
	id: 999999,
	firstName: "Jane",
	lastName: "DOE",
	group: "EPP",
	country: "fr",
	seat: null,
};

test("builds an active record from inout when parltrack has none", function() {
	const r = with_inout(null, io, mep);

	assert.strictEqual(r.active, true);
	assert.strictEqual(r.UserID, io.id);
	assert.strictEqual(r.Name.full, io.fullName);
	assert.deepStrictEqual(r.Groups, [{
		role: "Member",
		Organization: "Group of the European People's Party (Christian Democrats)",
		start: io.start,
		end: "9",
	}]);
	assert.deepStrictEqual(r.Constituencies, [{
		start: io.start,
		end: "9",
		party: io.party,
		country: "France",
		term: 10,
	}]);
});

test("replaces running mandates but keeps history and other parltrack data", function() {
	const stale = {
		UserID: io.id,
		active: false,
		Name: { sur: "Jane", family: "DOE", full: "Jane DOE" },
		Birth: { date: "1970-01-01T00:00:00" },
		Groups: [
			{ Organization: "Old group", start: "2019-07-02", end: "2024-07-15" },
			{ Organization: "Stale running group", start: "2024-07-16", end: "9999-99-99" },
		],
		Constituencies: [
			{ start: "2019-07-02", end: "2024-07-15", party: "Old", country: "France" },
		],
	};

	const r = with_inout(stale, io, mep);

	assert.strictEqual(r.active, true);
	assert.deepStrictEqual(r.Birth, stale.Birth);
	assert.strictEqual(r.Groups.length, 2); // ended one kept, stale running one replaced
	assert.deepStrictEqual(r.Groups[0], stale.Groups[0]);
	assert.strictEqual(r.Groups[1].Organization, "Group of the European People's Party (Christian Democrats)");
	assert.strictEqual(r.Constituencies.length, 2);
	assert.deepStrictEqual(r.Constituencies[0], stale.Constituencies[0]);
});
