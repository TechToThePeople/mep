"use strict";

// Minimal client for the European Parliament Open Data API.
//   https://data.europarl.europa.eu/en/developer-corner/opendata-api
//
// The API asks for an identifying User-Agent, rate-limits bursts (we saw 429
// after ~35 quick requests), and answers 204 for empty result sets.

const fetch = require("node-fetch");

const API = "https://data.europarl.europa.eu/api/v2";
const DELAY = 400; // ms between requests
const USER_AGENT = "mep-list-1.0.0 (+https://mep.techtothepeople.org)";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const get = async function(endpoint, attempt) {
	attempt = attempt || 1;
	const url = endpoint.startsWith("http") ? endpoint : API + endpoint;
	const res = await fetch(url, { headers: { Accept: "application/ld+json", "User-Agent": USER_AGENT } });
	await sleep(DELAY);
	if (res.status === 429) {
		// the API answers with retry-after: 60; wait it out rather than give up
		const wait = (Number(res.headers.get("retry-after")) || 30) + 2;
		if (attempt > 5) throw new Error("rate limited, giving up for " + url);
		console.log("[openData] rate limited, waiting %ds", wait);
		await sleep(wait * 1000);
		return get(url, attempt + 1);
	}
	if (res.status === 204) return null; // empty result
	if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
	return res.json();
};

module.exports = { API, get, sleep };
