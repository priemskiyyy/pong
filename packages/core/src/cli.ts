#!/usr/bin/env node
import { createIo } from "src/cli/createIo";
import { runCli } from "src/cli/runCli";
import { takeOutput } from "src/cli/takeOutput";
import { watchEnd } from "src/cli/watchEnd";

const given = process.argv.slice(2);
const write = takeOutput();
const finish = watchEnd(given.join(" "));
const end = await runCli(given, createIo({ folder: process.cwd(), write }));

finish();

// The app may have opened a database, and nobody closes that. A page stays until somebody stops it.
if (typeof end === "number") {
  process.exit(end);
}
