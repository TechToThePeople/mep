"use strict";

const test = require("node:test");
const assert = require("node:assert");

const { toGenderMap, collectGenders } = require("./open-data.js");

test("maps the two known sexes to F and M", function() {
	const map = toGenderMap({ FEMALE: ["1", "2"], MALE: ["3"] });

	assert.deepStrictEqual(map, { 1: "F", 2: "F", 3: "M" });
});

test("drops the values that do not describe a sex", function() {
	const map = toGenderMap({ FEMALE: ["1"], NAP: ["2"], NKN: ["3"], NST: ["4"] });

	assert.deepStrictEqual(map, { 1: "F" });
});

test("tolerates an empty result set", function() {
	assert.deepStrictEqual(toGenderMap({ FEMALE: [], MALE: [] }), {});
});

test("sweeps every sex over every page", async function() {
	const calls = [];
	const fake = async function(endpoint) {
		calls.push(endpoint);
		const gender = /gender=(\w+)/.exec(endpoint)[1];
		const offset = Number(/offset=(\d+)/.exec(endpoint)[1]);
		if (offset > 0) return { data: gender === "FEMALE" ? [{ identifier: "f100" }] : [] };
		return { data: gender === "FEMALE"
			? Array.from({ length: 100 }, function(_, i) { return { identifier: "f" + i }; })
			: [{ identifier: "m0" }, { identifier: "m1" }] };
	};

	const lists = await collectGenders(fake);

	assert.strictEqual(lists.FEMALE.length, 101, "follows the cursor to the next page");
	assert.strictEqual(lists.MALE.length, 2, "stops on a short page");
	assert.strictEqual(calls.filter(function(c) { return c.includes("gender=FEMALE") }).length, 2);
});
