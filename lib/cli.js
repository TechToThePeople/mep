"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const abs = (...parts) => path.join(root, ...parts);
const read = (file) => fs.readFileSync(abs(file), "utf8");
const write = (file, content) => {
	fs.mkdirSync(path.dirname(abs(file)), { recursive: true });
	fs.writeFileSync(abs(file), content);
};

const run = (tasks, name) =>
	new Promise((resolve, reject) => {
		console.log(`> ${name}`);
		tasks[name]((err) => (err ? reject(err) : resolve()));
	});

// Entry point for the data/site scripts: `node <script> <task>`. With no
// argument the first named group runs, e.g. "all".
function dispatch(tasks, groups) {
	const command = process.argv[2] || Object.keys(groups)[0];
	if (groups[command]) {
		return (async () => {
			for (const step of groups[command]) await run(tasks, step);
		})();
	}
	if (tasks[command]) return run(tasks, command);
	console.error(`unknown task: ${command}`);
	console.error(`tasks: ${Object.keys(tasks).join(", ")}`);
	console.error(`groups: ${Object.keys(groups).join(", ")}`);
	process.exitCode = 1;
	return Promise.resolve();
}

module.exports = { abs, read, write, run, dispatch };
