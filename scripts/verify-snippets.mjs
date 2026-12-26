import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { build } from "tsdown";
import ts from "typescript";
import { startVitest } from "vitest/node";
import { packages, workspace } from "./packages.mjs";

// Compiles every `ts` and `tsx` fence of the READMEs and the skills, so that an example cannot drift from the API it shows. A fence with tests of Vitest has to pass, too.
//
// - A file is one application. A fence whose first line is `// src/pong.ts` is that module for the other fences, and what it does not write itself is in `scripts/snippets`.
// - `no-check` skips a fence, and `expect-error=TS2322` requires that error. Both are the words of TanStack Intent, which compiles the skills against `src/index.ts`. A fence that only this script can check says `no-check` to Intent, and `<!-- snippet: check -->` above it to us.

const output = path.join(workspace, ".artifacts", "snippets");
const fixtures = path.join(workspace, "scripts", "snippets");
const surface = path.join(workspace, ".artifacts", "surface");
const MARKER = "<!-- snippet: check -->";
const FENCE = /^```(tsx?)(?: (.*))?$/;
// A fence that looks like code to a reader, and that nothing would compile.
const UNREAD = /^\s*(?:```|~~~)\W*(?:tsx?|[cm]ts|typescript)\b/i;

const failures = [];
const tests = [];
let checked = 0;

const listMarkdown = (directory) =>
  readdirSync(path.join(workspace, directory), {
    recursive: true,
    withFileTypes: true,
  }).flatMap(({ name, parentPath }) => {
    if (!name.endsWith(".md") || parentPath.includes("node_modules")) {
      return [];
    }

    return [path.relative(workspace, path.join(parentPath, name))];
  });

// Why nobody would compile this fence, or null.
const findGap = ({ match, text, properties, above }) => {
  if (match === undefined) {
    if (UNREAD.test(text)) {
      return "write this fence as ```ts or ```tsx at the start of the line, or nobody checks it";
    }

    return null;
  }

  if (properties.includes("no-check") && above !== MARKER) {
    return `nobody checks this fence. Put ${MARKER} above it`;
  }

  return null;
};

const readFences = (file) => {
  const fences = [];
  let open = null;
  let above = "";

  for (const [index, text] of readFileSync(path.join(workspace, file), "utf8")
    .split("\n")
    .entries()) {
    if (open !== null && text === "```") {
      fences.push(open);
      open = null;
      continue;
    }

    if (open !== null) {
      open.body.push(text);
      continue;
    }

    const [match, extension, properties = ""] = text.match(FENCE) ?? [];

    const gap = findGap({ match, text, properties, above });

    if (gap !== null) {
      failures.push(`${file}:${index + 1}: ${gap}`);
    }

    if (match !== undefined) {
      open = { file, line: index + 1, extension, properties, body: [] };
    }

    if (text !== "") {
      above = text;
    }
  }

  return fences;
};

rmSync(output, { recursive: true, force: true });
rmSync(surface, { recursive: true, force: true });

const adapters = packages.flatMap(({ directory, manifest }) => {
  if (!directory.startsWith("packages/adapters/")) {
    return [];
  }

  return [{ directory, name: manifest.name, file: path.basename(directory) }];
});

const SURFACES = [
  {
    directory: "packages/core",
    entry: [
      "src/index.ts",
      "src/testing.ts",
      "src/development.ts",
      "src/effect.ts",
    ],
  },
  { directory: "packages/react", entry: { "pong-react": "src/index.ts" } },
  ...adapters.map(({ directory, file }) => ({
    directory,
    entry: { [`pong-${file}`]: "src/index.ts" },
  })),
  {
    directory: "packages/adapters/postgres",
    entry: { "pong-postgres-effect": "src/effect.ts" },
  },
];

for (const { directory, entry } of SURFACES) {
  await build({
    config: false,
    cwd: path.join(workspace, directory),
    entry,
    outDir: surface,
    clean: false,
    platform: "neutral",
    dts: { emitDtsOnly: true },
    logLevel: "error",
  });
}

// What an app has besides Pong, from the package that is tested with it.
const drivers = path.join(workspace, "packages/adapters/postgres/node_modules");
const emails = path.join(workspace, "packages/adapters/resend/node_modules");
const phones = path.join(workspace, "packages/adapters/chime/node_modules");
const pushes = path.join(workspace, "packages/adapters/expo/node_modules");
const alerts = path.join(workspace, "packages/adapters/slack/node_modules");

const spans = path.join(
  workspace,
  "packages/adapters/opentelemetry/node_modules",
);

const texts = path.join(workspace, "packages/adapters/twilio/node_modules");

const options = ts.convertCompilerOptionsFromJson(
  {
    target: "ES2022",
    lib: ["ES2022", "DOM", "DOM.Iterable"],
    module: "ESNext",
    moduleResolution: "Bundler",
    jsx: "react-jsx",
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    skipLibCheck: true,
    noEmit: true,
    types: ["node"],
  },
  workspace,
).options;

const files = [
  "README.md",
  // The reference repeats the short examples of the types, and those are pieces of code.
  ...listMarkdown("docs").filter(
    (file) => !file.startsWith("docs/reference/types/"),
  ),
  ...packages.flatMap(({ directory }) => listMarkdown(directory)),
];

for (const file of files) {
  const directory = path.join(output, file.replace(/\W+/g, "_"));

  const fences = readFences(file);
  const paths = new Set();

  for (const fence of fences) {
    const [, name] =
      fence.body[0]?.match(/^\/\/ (src\/[\w/.-]+|pong\.config\.ts)$/) ?? [];

    fence.path = path.join(
      directory,
      name ?? `line${fence.line}.${fence.extension}`,
    );

    if (paths.has(fence.path)) {
      failures.push(`${file}:${fence.line}: a second fence is ${name} too`);
    }

    if (fence.body.some((text) => text.endsWith('from "vitest";'))) {
      tests.push(fence.path);
    }

    paths.add(fence.path);
    mkdirSync(path.dirname(fence.path), { recursive: true });
    writeFileSync(fence.path, `${fence.body.join("\n")}\nexport {};\n`);
  }

  const program = ts.createProgram({
    rootNames: fences.map((fence) => fence.path),
    options: {
      ...options,
      paths: {
        "@priemskiyyy/pong": [path.join(surface, "index.d.ts")],
        "@priemskiyyy/pong/testing": [path.join(surface, "testing.d.ts")],
        "@priemskiyyy/pong/development": [
          path.join(surface, "development.d.ts"),
        ],
        "@priemskiyyy/pong/effect": [path.join(surface, "effect.d.ts")],
        "@priemskiyyy/pong-postgres/effect": [
          path.join(surface, "pong-postgres-effect.d.ts"),
        ],
        "@effect/sql-pg": [
          path.join(drivers, "@effect/sql-pg/dist/index.d.ts"),
        ],
        "@priemskiyyy/pong-react": [path.join(surface, "pong-react.d.ts")],
        "@priemskiyyy/chime/protocol": [
          path.join(phones, "@priemskiyyy/chime/dist/protocol.d.ts"),
        ],
        ...Object.fromEntries(
          adapters.map(({ name, file }) => [
            name,
            [path.join(surface, `pong-${file}.d.ts`)],
          ]),
        ),
        resend: [path.join(emails, "resend")],
        "expo-server-sdk": [path.join(pushes, "expo-server-sdk")],
        "@slack/web-api": [path.join(alerts, "@slack/web-api")],
        "@opentelemetry/api": [path.join(spans, "@opentelemetry/api")],
        twilio: [path.join(texts, "twilio")],
        pg: [path.join(drivers, "@types/pg")],
        postgres: [path.join(drivers, "postgres")],
        "drizzle-orm": [path.join(drivers, "drizzle-orm")],
        "drizzle-orm/*": [path.join(drivers, "drizzle-orm/*")],
        "src/*": [path.join(directory, "src/*"), path.join(fixtures, "src/*")],
      },
    },
  });

  const diagnostics = ts.getPreEmitDiagnostics(program);

  // What a fence imports from `scripts/snippets` has to be right as well, or it is `any`.
  for (const { file: source, messageText } of diagnostics) {
    if (source === undefined || source.fileName.startsWith(fixtures)) {
      failures.push(
        `${source?.fileName ?? file}: ${ts.flattenDiagnosticMessageText(messageText, "\n")}`,
      );
    }
  }

  for (const fence of fences) {
    const own = diagnostics.filter(
      (diagnostic) => diagnostic.file?.fileName === fence.path,
    );

    const codes = own.map(({ code }) => `TS${code}`);
    const [, expected] = fence.properties.match(/expect-error=(TS\d+)/) ?? [];

    checked += 1;

    if (expected !== undefined && codes.join() !== expected) {
      failures.push(
        `${file}:${fence.line}: expected ${expected}, got ${codes.join(", ") || "no error"}`,
      );
    }

    for (const { start, file: source, messageText, code } of own) {
      if (expected === `TS${code}`) {
        continue;
      }

      const { line } = source.getLineAndCharacterOfPosition(start ?? 0);

      failures.push(
        `${file}:${fence.line + line + 1}: TS${code} ${ts.flattenDiagnosticMessageText(messageText, "\n")}`,
      );
    }
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

const core = path.join(workspace, "packages/core/src");

const entries = new Map([
  ["@priemskiyyy/pong", path.join(core, "index.ts")],
  ["@priemskiyyy/pong/testing", path.join(core, "testing.ts")],
  ["@priemskiyyy/pong/development", path.join(core, "development.ts")],
  ["@priemskiyyy/pong/effect", path.join(core, "effect.ts")],
  ...adapters.map(({ name, directory }) => [
    name,
    path.join(workspace, directory, "src/index.ts"),
  ]),
  ["pg", path.join(drivers, "pg/lib/index.js")],
]);

// The same modules as above, but with the code behind them.
const modules = {
  name: "pong-snippets",
  enforce: "pre",
  resolveId: (specifier, importer = "") => {
    if (!specifier.startsWith("src/")) {
      return entries.get(specifier) ?? null;
    }

    const [application] = path.relative(output, importer).split(path.sep);

    const directories = importer.startsWith(output)
      ? [path.join(output, application), fixtures]
      : [path.join(importer.slice(0, importer.lastIndexOf("/src/")))];

    return (
      directories
        .flatMap((directory) => [
          path.join(directory, `${specifier}.ts`),
          path.join(directory, `${specifier}.tsx`),
        ])
        .find((file) => existsSync(file)) ?? null
    );
  },
};

const vitest = await startVitest(
  "test",
  [],
  {
    config: false,
    root: workspace,
    include: tests.map((file) => path.relative(workspace, file)),
    reporters: ["dot"],
    watch: false,
  },
  { plugins: [modules] },
);

const passed = vitest.state
  .getFiles()
  .filter(({ result }) => result?.state === "pass").length;

await vitest.close();

if (tests.length === 0 || passed !== tests.length) {
  console.error(`${passed} of ${tests.length} snippets with tests passed.`);
  process.exit(1);
}

console.log(
  `${checked} snippets of ${files.length} files compile, and none is skipped. The tests of ${tests.length} of them pass.`,
);
