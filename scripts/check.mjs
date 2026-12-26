import { spawn } from "node:child_process";
import { performance } from "node:perf_hooks";
import { workspace } from "./packages.mjs";

// The adapter reads the types of the core from its build, and a fresh clone has none. Everything at once would measure the machine and not the types, so the scale runs alone. The evals build and pack the core, so nobody else may read it meanwhile.
const STEPS = [
  ["build"],
  [
    "lint:prettier",
    "lint:typescript",
    "lint:words",
    "lint:skills",
    "test:unit",
  ],
  ["lint:eslint", "test:contracts", "test:any", "verify:snippets"],
  ["build:docs"],
  ["verify:docs"],
  ["test:lint", "test:package"],
  ["test:evals"],
  ["test:oracles", "test:races"],
  ["test:sqlite", "test:races:sqlite"],
  ["test:races:effect"],
  ["test:postgres"],
  ["test:scale"],
];

const run = (name) =>
  new Promise((resolve) => {
    const start = performance.now();
    const output = [];
    const child = spawn("pnpm", ["--silent", "run", name], { cwd: workspace });

    child.stdout.on("data", (chunk) => output.push(chunk));
    child.stderr.on("data", (chunk) => output.push(chunk));
    child.on("close", (code) => {
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      const lines = Buffer.concat(output).toString().trimEnd().split("\n");

      if (code === 0) {
        console.log(`ok     ${name} (${seconds}s) ${lines.at(-1)}`);
      } else {
        console.log(`FAILED ${name} (${seconds}s)\n${lines.join("\n")}`);
      }

      resolve(code === 0);
    });
  });

const answers = [];

for (const names of STEPS) {
  answers.push(...(await Promise.all(names.map(run))));
}

if (answers.includes(false)) {
  process.exit(1);
}

console.log(`\nAll ${answers.length} checks passed.`);
