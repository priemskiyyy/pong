import { spawn } from "node:child_process";
import { rm } from "node:fs/promises";
import path from "node:path";
import { build } from "tsdown";
import { workspace } from "./packages.mjs";

// Builds a run from the sources as they are, and starts it: real processes, real sockets and the real clock.
//
// node scripts/with-postgres.mjs -- node scripts/run.mjs crash

const [name = ""] = process.argv.slice(2);
const core = path.join(workspace, "packages/core/src");
const adapter = path.join(workspace, "packages/adapters/postgres");
const output = path.join(workspace, ".artifacts/runs", name);

const RUNS = {
  crash: {
    entry: {
      run: "src/runs/crash/crash.run.ts",
      server: "src/runs/crash/server.ts",
    },
    // Its waits are shorter, and its rules are the same.
    standIns: [
      "src/engine/createEnvironment",
      "src/engine/settling/getPause",
      "src/engine/time/HOUR",
      "src/engine/time/MINUTE",
      "src/engine/readMemory",
    ],
  },
  load: {
    entry: {
      run: "src/runs/load/load.run.ts",
      server: "src/runs/load/server.ts",
    },
    standIns: [],
  },
};

const run = RUNS[name];

if (run === undefined) {
  console.error(`run: one of ${Object.keys(RUNS).join(", ")}`);
  process.exit(2);
}

await rm(output, { recursive: true, force: true });
await build({
  config: false,
  cwd: adapter,
  entry: run.entry,
  outDir: output,
  format: "esm",
  platform: "node",
  target: "es2022",
  dts: false,
  logLevel: "warn",
  outExtensions: () => ({ js: ".mjs" }),
  deps: { alwaysBundle: [/^@priemskiyyy\//] },
  plugins: [
    {
      name: "pong-package-sources",
      resolveId: {
        order: "pre",
        handler(specifier, importer) {
          if (specifier === "@priemskiyyy/pong") {
            return path.join(core, "index.ts");
          }

          if (!specifier.startsWith("src/") || importer === undefined) {
            return null;
          }

          if (run.standIns.includes(specifier) && importer.startsWith(core)) {
            return path.join(
              adapter,
              "src/runs/shortened",
              `${path.basename(specifier)}.ts`,
            );
          }

          const [root] = importer.split("/src/");

          return `${root}/${specifier}.ts`;
        },
      },
    },
  ],
});

const child = spawn(process.execPath, [path.join(output, "run.mjs")], {
  cwd: adapter,
  stdio: "inherit",
});

child.on("close", (code) => process.exit(code ?? 1));
