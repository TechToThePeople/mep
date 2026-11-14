#!/usr/bin/env node
"use strict";

// Site build: root index.html from src/, and the vendor bundles in build/.
//   node site.js          html, css and js
//   node site.js <task>   one of: html, css, js
//
// html belongs here, not in data.js: src/index.html is the real page and the
// task rewrites its relative paths onto a copy. The date it stamps comes from
// data/updated.txt, written by data.js, so the page shows data freshness.

const { read, write, dispatch } = require("./lib/cli");

const today = () => new Date().toISOString().slice(0, 10);

// When the data was last refreshed. Falls back to today on a fresh checkout
// where data.js has not run yet, or if the stamp file cannot be trusted.
const dataDate = () => {
	try {
		const stamp = read("data/updated.txt").trim();
		if (/^\d{4}-\d{2}-\d{2}$/.test(stamp)) return stamp;
	} catch {
		// no stamp file yet
	}
	return today();
};

const cssFiles = [
	"node_modules/dc/dc.css",
	"node_modules/bootstrap/dist/css/bootstrap.css",
	"node_modules/d3-tip/examples/example-styles.css",
	"node_modules/bootstrap-material-design/dist/css/bootstrap-material-design.css",
];

const jsFiles = [
	"node_modules/jquery/dist/jquery.js",
	"node_modules/blueimp-tmpl/js/tmpl.js",
	"node_modules/d3/d3.js",
	"node_modules/d3-tip/index.js",
	"node_modules/crossfilter2/crossfilter.js",
	"node_modules/reductio/reductio.js",
	"node_modules/dc/dc.js",
	"node_modules/bootstrap/dist/js/bootstrap.js",
	"node_modules/moment/moment.js",
];

const tasks = {
	html(cb) {
		write(
			"index.html",
			read("src/index.html")
				.split("$UPDATE_DATE")
				.join(dataDate())
				.split("../data/")
				.join("data/")
				.split("../build/")
				.join("build/")
		);
		cb();
	},

	css(cb) {
		const CleanCSS = require("clean-css");
		const output = new CleanCSS({ level: { 1: { specialComments: 0 } } }).minify(
			cssFiles.map(read).join("\n")
		);
		if (output.errors.length) return cb(new Error(output.errors.join("\n")));
		write("build/css/all.css", output.styles + "\n");
		cb();
	},

	js(cb) {
		const uglify = require("uglify-js");
		const bundle = jsFiles.map(read).join("\n");
		write("build/js/all.js", bundle);
		const output = uglify.minify(bundle, {});
		if (output.error) return cb(output.error);
		write("build/js/all.min.js", output.code);
		cb();
	},
};

const groups = {
	all: ["html", "css", "js"],
	bundles: ["css", "js"],
};

dispatch(tasks, groups).catch((err) => {
	console.error(err);
	process.exitCode = 1;
});
