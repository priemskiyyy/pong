import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import ts from "typescript";
import { workspace } from "./packages.mjs";

// A real app has many notifications, and its editor checks them on every key. This writes an app with 200 of them, and measures.
// The seconds depend on the machine, so only the number of type instantiations is a limit: it is the same everywhere.

const FEATURES = 20;
const NOTIFICATIONS = 10;
const LIMIT = { instantiations: 400_000 };

const directory = path.join(workspace, ".artifacts", "scale");
const core = path.join(workspace, "packages/core");

const toNotification = (index) => `
export const changed${index} = notification({
  kind: "activity",
  to: "user",
  data: { message, room, change: z.object({ number: z.literal(${index}), text: z.string() }) },
  access: ({ to, message }) => db.canRead(to, message),
  channels: {
    push: "now",
    inbox: "now",
    email: { when: { after: "1h", unless: "seen" }, content: ({ message, change }) => ({ subject: change.text, body: <p>{message.text}</p> }) },
    sms: { unless: "push" },
  },
  group: { by: ({ room }) => room, within: "2m" },
  content: ({ message, room, change, count }) => ({
    title: \`\${message.from.name} in \${room.name}\`,
    text: count === 1 ? change.text : \`\${count} new\`,
    opens: app.room(room),
  }),
});`;

const range = (length) => Array.from({ length }, (_, index) => index);

rmSync(directory, { recursive: true, force: true });
mkdirSync(directory, { recursive: true });

for (const feature of range(FEATURES)) {
  writeFileSync(
    path.join(directory, `feature${feature}.notifications.tsx`),
    `import { z } from "zod";
import { db } from "src/sample/db";
import { app, message, notification, room } from "src/sample/pong";
${range(NOTIFICATIONS).map(toNotification).join("\n")}
`,
  );
}

const names = range(FEATURES).map((feature) => `feature${feature}`);

writeFileSync(
  path.join(directory, "server.ts"),
  `${names.map((name) => `import * as ${name} from "./${name}.notifications";`).join("\n")}
import { given } from "src/contracts/given.fixture";
import { pong } from "src/sample/pong";

const served = pong.serve({ ${names.join(", ")} });
const { tx, bob, message, room } = given;

${names.map((name) => `export const sent${name} = served.notify.${name}.changed0({ to: bob, message, room, change: { number: 0, text: "" } }, { tx });`).join("\n")}
export const settings = served.person({ user: bob }).settings().then(({ each }) => each.feature7.changed3.email);
`,
);

const config = path.join(directory, "tsconfig.json");

writeFileSync(
  config,
  JSON.stringify({
    extends: path.join(core, "tsconfig.json"),
    compilerOptions: { paths: { "src/*": [path.join(core, "src/*")] } },
    include: ["*.ts", "*.tsx"],
    exclude: [],
  }),
);

const { fileNames, options } = ts.parseJsonConfigFileContent(
  ts.readConfigFile(config, ts.sys.readFile).config,
  ts.sys,
  directory,
);

// The same program without the 200, to know what the libraries cost on their own.
const check = (rootNames) => {
  const program = ts.createProgram({ rootNames, options });
  const start = performance.now();
  const diagnostics = ts.getPreEmitDiagnostics(program);

  return {
    seconds: (performance.now() - start) / 1000,
    instantiations: program.getInstantiationCount(),
    diagnostics,
  };
};

const base = check([path.join(core, "src/sample/pong.ts")]);
const all = check(fileNames);

if (all.diagnostics.length > 0) {
  console.error(
    ts.formatDiagnostics(all.diagnostics.slice(0, 5), {
      getCanonicalFileName: (name) => name,
      getCurrentDirectory: () => workspace,
      getNewLine: () => "\n",
    }),
  );
  process.exit(1);
}

const native = spawnSync(
  path.join(workspace, "tools/typescript-7/node_modules/.bin/tsc"),
  ["--noEmit", "--extendedDiagnostics", "-p", config],
  { encoding: "utf8" },
);

if (native.status !== 0) {
  console.error(native.stdout, native.stderr);
  process.exit(1);
}

const nativeSeconds = native.stdout.match(/Total time:\s+([\d.]+)s/)?.[1];
const instantiations = all.instantiations - base.instantiations;
const count = FEATURES * NOTIFICATIONS;

console.log(
  `${count} notifications: ${Math.round(instantiations / count)} instantiations each, ${instantiations} together (limit ${LIMIT.instantiations}).
TypeScript ${ts.version}: ${all.seconds.toFixed(2)}s to check, ${base.seconds.toFixed(2)}s without them. TypeScript 7: ${nativeSeconds}s in total.`,
);

if (instantiations > LIMIT.instantiations) {
  console.error(
    "Too many. Simplify the types of `channels` first, and only then raise the limit.",
  );
  process.exit(1);
}
