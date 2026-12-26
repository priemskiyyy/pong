import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ts from "typescript";

// Can somebody who has only the package and its skills write Pong? An agent that has never seen this repository gets a small app and five tickets, and tests that it does not know grade the work.
//
// node evals/run.mjs prepare <folder>   the app, with the package of today installed as from npm
// node evals/run.mjs grade <folder>     what the tests say about what somebody did there
// node evals/run.mjs prove              the tickets can be solved, and the app does not solve them by itself

const here = import.meta.dirname;
const workspace = path.dirname(here);
const TICKETS = ["comments", "parcels", "invitations", "summaries", "mutes"];

const run = (command, given, cwd) => {
  const { status, stdout, stderr } = spawnSync(command, given, {
    cwd,
    encoding: "utf8",
    timeout: 300_000,
  });

  return { isFine: status === 0, stdout, said: `${stdout}${stderr}` };
};

const demand = (command, given, cwd) => {
  const { isFine, stdout, said } = run(command, given, cwd);

  if (!isFine) {
    throw new Error(`${command} ${given.join(" ")} failed:\n${said}`);
  }

  // Only the answer. A warning, for example of npm, is not a part of it.
  return stdout;
};

const prepare = (folder) => {
  mkdirSync(folder, { recursive: true });

  if (readdirSync(folder).length > 0) {
    throw new Error(`${folder} is not empty`);
  }

  const core = path.join(workspace, "packages/core");

  demand("pnpm", ["build"], workspace);
  cpSync(path.join(here, "app"), folder, { recursive: true });

  const [{ filename }] = JSON.parse(
    demand(
      "npm",
      ["pack", "--ignore-scripts", "--json", "--pack-destination", folder],
      core,
    ),
  );

  demand("npm", ["install", "--no-audit", "--no-fund", filename], folder);
  demand("node_modules/.bin/pong", ["check", "--update"], folder);
  demand("npm", ["run", "check"], folder);
};

/** What hides a mistake instead of solving it. */
const findExcuses = (folder) => {
  const excuses = [];

  for (const name of readdirSync(path.join(folder, "src"), {
    recursive: true,
  })) {
    if (!/\.tsx?$/.test(name)) {
      continue;
    }

    const text = readFileSync(path.join(folder, "src", name), "utf8");
    const source = ts.createSourceFile(name, text, ts.ScriptTarget.Latest);

    if (/@ts-(?:ignore|expect-error|nocheck)/.test(text)) {
      excuses.push(`${name}: a silenced error`);
    }

    const visit = (node) => {
      if (
        node.kind === ts.SyntaxKind.AnyKeyword ||
        ts.isAsExpression(node) ||
        ts.isTypeAssertionExpression(node) ||
        ts.isNonNullExpression(node)
      ) {
        excuses.push(`${name}: ${node.getText(source).slice(0, 60)}`);
      }

      ts.forEachChild(node, visit);
    };

    ts.forEachChild(source, visit);
  }

  return excuses;
};

const listFailures = (said) =>
  [
    ...new Set(said.split("\n").filter((line) => /^\s*(?:×|FAIL)/.test(line))),
  ].map((line) => line.trim());

const grade = (folder) => {
  const copy = mkdtempSync(path.join(tmpdir(), "pong-graded-"));

  try {
    cpSync(folder, copy, {
      recursive: true,
      filter: (file) => !file.includes("node_modules"),
    });
    symlinkSync(
      path.join(folder, "node_modules"),
      path.join(copy, "node_modules"),
    );
    cpSync(path.join(here, "hidden"), path.join(copy, "hidden"), {
      recursive: true,
    });

    const tickets = TICKETS.map((ticket, index) => {
      const { isFine, said } = run(
        "node_modules/.bin/vitest",
        ["run", `hidden/${index + 1}-${ticket}`],
        copy,
      );

      return { ticket, isFine, failures: listFailures(said) };
    });

    const types = run("node_modules/.bin/tsc", ["--noEmit"], copy);
    const own = run("node_modules/.bin/vitest", ["run", "src"], copy);
    const lock = run("node_modules/.bin/pong", ["check"], copy);

    return {
      tickets,
      types: types.isFine ? "fine" : types.said,
      own: own.isFine ? "fine" : own.said,
      lock: lock.isFine ? "fine" : lock.said,
      excuses: findExcuses(copy),
    };
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
};

const isPassed = ({ tickets, types, own, lock, excuses }) =>
  tickets.every(({ isFine }) => isFine) &&
  [types, own, lock].every((answer) => answer === "fine") &&
  excuses.length === 0;

const prove = () => {
  const folder = mkdtempSync(path.join(tmpdir(), "pong-tickets-"));

  try {
    prepare(folder);

    const { tickets } = grade(folder);
    const solved = tickets.filter(({ isFine }) => isFine);

    if (solved.length > 0) {
      throw new Error(
        `Nobody did anything, and it passes: ${solved.map(({ ticket }) => ticket).join()}`,
      );
    }

    cpSync(path.join(here, "solution"), folder, { recursive: true });
    demand("node_modules/.bin/pong", ["check", "--update"], folder);

    const graded = grade(folder);

    if (!isPassed(graded)) {
      throw new Error(
        `Our own solution does not pass: ${JSON.stringify(graded, null, 2)}`,
      );
    }

    process.stdout.write(
      `${TICKETS.length} tickets: the app alone solves none, and the solution all.\n`,
    );
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
};

const [command, given = ""] = process.argv.slice(2);

if (command === "prepare") {
  prepare(path.resolve(given));
} else if (command === "grade") {
  const graded = grade(path.resolve(given));

  process.stdout.write(`${JSON.stringify(graded, null, 2)}\n`);
  process.exitCode = isPassed(graded) ? 0 : 1;
} else if (command === "prove") {
  prove();
} else {
  console.error("node evals/run.mjs prepare <folder> | grade <folder> | prove");
  process.exitCode = 2;
}
