import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import {
  cp,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { clearTimeout, setTimeout } from "node:timers";
import { stripVTControlCharacters } from "node:util";
import { mutations as withChime } from "./mutations.chime.mjs";
import { mutations as inDevelopment } from "./mutations.development.mjs";
import { mutations as inEffect } from "./mutations.effect.mjs";
import { mutations as withExpo } from "./mutations.expo.mjs";
import { mutations as betweenDeploys } from "./mutations.lock.mjs";
import { mutations as inTheEngine } from "./mutations.mjs";
import { mutations as inTheSql } from "./mutations.postgres.mjs";
import { mutations as onTheScreen } from "./mutations.react.mjs";
import { mutations as withResend } from "./mutations.resend.mjs";
import { mutations as withSlack } from "./mutations.slack.mjs";
import { mutations as onTheWay } from "./mutations.tracing.mjs";
import { mutations as withTwilio } from "./mutations.twilio.mjs";
import { packages, workspace } from "./packages.mjs";

// Breaks each law once and asks everybody who should notice. It works in copies, so nothing here is ever broken.
//
// node scripts/mutate.mjs                                             the engine on memory(), and the providers
// node scripts/with-postgres.mjs -- node scripts/mutate.mjs           the SQL, on Postgres
// node scripts/mutate.mjs waits for another                           only those with these words
const LAWS = 22;
// Code that never comes to rest does not let vitest stop it.
const LIMIT = 5 * 60_000;
const IS_ON_POSTGRES = process.env.PONG_STORE === "postgres";

const mutations = IS_ON_POSTGRES
  ? inTheSql
  : [
      ...inTheEngine,
      ...inEffect,
      ...inDevelopment,
      ...betweenDeploys,
      ...withResend,
      ...withExpo,
      ...withChime,
      ...withSlack,
      ...withTwilio,
      ...onTheWay,
      ...onTheScreen,
    ];

const COPIED = [
  "package.json",
  "tsconfig.json",
  "vitest.config.ts",
  "packages",
];

const read = JSON.parse(
  await readFile(path.join(workspace, "package.json"), "utf8"),
);

const getCommand = (check) => {
  if (check === "races") {
    return read.scripts["test:races"].split(" ");
  }

  if (check === "effect/races") {
    return read.scripts["test:races:effect"].split(" ");
  }

  if (/^(?:adapters|react)\//.test(check)) {
    return ["vitest", "run", `packages/${check}.`];
  }

  if (IS_ON_POSTGRES && !check.startsWith("laws/")) {
    return ["vitest", "run", `packages/adapters/postgres/src/${check}.`];
  }

  return ["vitest", "run", `packages/core/src/${check}.`];
};

const run = (root, check) =>
  new Promise((resolve) => {
    const [command, ...parts] = getCommand(check);
    const output = [];

    const child = spawn(path.join(root, "node_modules/.bin", command), parts, {
      cwd: root,
      env: {
        ...process.env,
        PATH: `${path.join(root, "node_modules/.bin")}:${process.env.PATH}`,
      },
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    });

    // With everybody it has started, which is what is busy.
    const limit = setTimeout(() => {
      output.push(Buffer.from(`\nStopped after ${LIMIT / 60_000} minutes`));
      process.kill(-child.pid, "SIGKILL");
    }, LIMIT);

    child.stdout.on("data", (chunk) => output.push(chunk));
    child.stderr.on("data", (chunk) => output.push(chunk));
    child.on("close", (code) => {
      clearTimeout(limit);

      const text = stripVTControlCharacters(Buffer.concat(output).toString());

      resolve({ code, text });
    });
  });

// Code that does not even start is not noticed by anybody, it is only broken.
const readVerdict = ({ code, text }) => {
  if (code === 0) {
    return "green";
  }

  if (/Tests\s+\d+ failed/.test(text) || /failed: assert:/.test(text)) {
    return "red";
  }

  // Something that would have ended the process of an app.
  if (/Errors\s+\d+ error/.test(text) && !text.includes("Failed Suites")) {
    return "red";
  }

  return "broken";
};

const missing = Array.from({ length: LAWS }, (_, index) => index + 1).filter(
  (law) => !mutations.some((mutation) => mutation.law === law),
);

if (!IS_ON_POSTGRES) {
  assert.deepEqual(missing, [], "Laws that nobody breaks");
}

const misfits = [];

for (const { bug, file, before } of mutations) {
  const source = await readFile(path.join(workspace, file), "utf8");

  if (source.split(before).length !== 2) {
    misfits.push(`${bug}: ${file}`);
  }
}

assert.deepEqual(misfits, [], "The code has changed, and these do not fit");

const wanted = process.argv.slice(2).join(" ");
const chosen = mutations.filter(({ bug }) => bug.includes(wanted));

assert.notEqual(chosen.length, 0, `No bug is about "${wanted}"`);

const checks = [...new Set(chosen.flatMap(({ noticed }) => noticed))];

const queue = [
  ...checks.map((check) => ({ check, expected: "green", mutation: null })),
  ...chosen.flatMap((mutation) =>
    mutation.noticed.map((check) => ({ check, expected: "red", mutation })),
  ),
];

const total = queue.length;
const wrong = [];

const breakIt = async (root, { file, before, after }) => {
  const place = path.join(root, file);
  const source = await readFile(place, "utf8");

  await writeFile(
    place,
    source.replace(before, () => after),
  );

  return () => writeFile(place, source);
};

const work = async () => {
  const root = await mkdtemp(path.join(tmpdir(), "pong-mutate-"));

  try {
    for (const name of COPIED) {
      await cp(path.join(workspace, name), path.join(root, name), {
        recursive: true,
        filter: (from) => !/\/(?:node_modules|dist)$/.test(from),
      });
    }

    for (const place of ["", ...packages.map(({ directory }) => directory)]) {
      if (!existsSync(path.join(workspace, place, "node_modules"))) {
        continue;
      }

      await symlink(
        path.join(workspace, place, "node_modules"),
        path.join(root, place, "node_modules"),
      );
    }

    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const { check, expected, mutation } = next;
      const start = performance.now();

      const repair =
        mutation === null ? async () => {} : await breakIt(root, mutation);

      const answer = await run(root, check);
      const verdict = readVerdict(answer);
      const seconds = ((performance.now() - start) / 1000).toFixed(1);

      const about =
        mutation === null
          ? "nothing is broken"
          : [mutation.law, mutation.bug].filter(Boolean).join(": ");

      await repair();

      if (verdict === expected) {
        console.log(`ok     ${check} (${seconds}s) ${about}`);
      } else {
        wrong.push(`${check} was ${verdict}, not ${expected}: ${about}`);
        console.log(`WRONG  ${check} (${seconds}s) ${about}: ${verdict}`);
        console.log(answer.text.split("\n").slice(-25).join("\n"));
      }
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
};

await Promise.all(Array.from({ length: availableParallelism() }, work));

if (wrong.length > 0) {
  console.error(`\n${wrong.join("\n")}`);
  process.exit(1);
}

console.log(`\n${chosen.length} bugs, and everybody noticed (${total} runs).`);
