"use strict";

const test = require("node:test");
const assert = require("node:assert");

const { pickName } = require("./open-data-bodies.js");

const org = {
	label: "AFET",
	altLabel: { en: "Foreign Affairs" },
	prefLabel: { en: "Committee on Foreign Affairs" },
};

test("committees take the short name", function() {
	assert.strictEqual(pickName(org, true), "Foreign Affairs");
});

test("delegations take the official name", function() {
	assert.strictEqual(pickName(org, false), "Committee on Foreign Affairs");
});

test("falls back to the label when no name is translated", function() {
	assert.strictEqual(pickName({ label: "DEEA" }, false), "DEEA");
});

test("prefers whatever is available", function() {
	assert.strictEqual(pickName({ label: "X", prefLabel: { en: "Official" } }, true), "Official");
});
