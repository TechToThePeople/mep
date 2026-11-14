"use strict";

const test = require("node:test");
const assert = require("node:assert");

const { toGenderMap } = require("./open-data.js");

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
