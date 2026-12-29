import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import ts from "typescript";
import { assertReleasable } from "./assertReleasable.mjs";
import { packages, workspace } from "./packages.mjs";

// Builds and packs every package as it would be published, installs the tarballs into an empty app, and uses them there.

const artifacts = path.join(workspace, ".artifacts");
const consumer = mkdtempSync(path.join(tmpdir(), "pong-consumer-"));

const run = (command, args, cwd = consumer) => {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (error) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${error.stdout}\n${error.stderr}`,
      { cause: error },
    );
  }
};

const installFrom = (directories, name) => {
  const place = path.join(consumer, "node_modules", name);

  if (existsSync(place)) {
    return;
  }

  const source = directories
    .map((from) => path.join(workspace, from, "node_modules", name))
    .find((folder) => existsSync(folder));

  assert(source !== undefined, `Nobody installed ${name}`);
  mkdirSync(path.dirname(place), { recursive: true });
  symlinkSync(realpathSync(source), place);
};

const runPong = ({ given, end, says }) => {
  const { status, stdout, stderr } = spawnSync(
    "node_modules/.bin/pong",
    given,
    { cwd: consumer, encoding: "utf8", timeout: 30_000 },
  );

  assert.equal(status, end, `pong ${given.join(" ")}: ${stdout}${stderr}`);
  assert(
    `${stdout}${stderr}`.includes(says),
    `pong ${given.join(" ")} says ${stdout}${stderr}`,
  );
};

const findPort = () =>
  new Promise((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address();

      server.close(() => resolve(port));
    });
  });

/** The first five minutes: the file of the README as it stands there, and an email on the local page. */
const verifyStart = async () => {
  const readme = readFileSync(
    path.join(consumer, "node_modules/@priemskiyyy/pong/README.md"),
    "utf8",
  );

  const [, code] = readme.match(/```ts\n(\/\/ src\/hello\.ts\n.*?)```/s) ?? [];
  const port = await findPort();

  assert(code?.includes("development()"), "The README has no src/hello.ts");
  writeFileSync(
    path.join(consumer, "hello.ts"),
    code.replace("development()", `development({ port: ${port} })`),
  );

  const child = spawn("node", ["hello.ts"], {
    cwd: consumer,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let said = "";

  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (text) => {
      said += text;
    });
  }

  try {
    const end = Date.now() + 10_000;
    let sent = [];

    while (sent.length === 0 && Date.now() < end) {
      await setTimeout(100);

      const answer = await fetch(`http://localhost:${port}/outbox.json`).catch(
        () => null,
      );

      sent = (await answer?.json())?.sent ?? [];
    }

    assert.equal(sent[0]?.letter.address, "bob@acme.example", said);
    assert.equal(sent[0]?.letter.content.subject, "Ann says hello", said);
  } finally {
    child.kill();
  }
};

const FORBIDDEN = [ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.ReadonlyKeyword];

const verifyDeclaration = (file) => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  );

  const visit = (node) => {
    // `-readonly` takes one away.
    if (ts.isMappedTypeNode(node)) {
      assert(
        node.readonlyToken === undefined ||
          node.readonlyToken.kind === ts.SyntaxKind.MinusToken,
        `${file} adds readonly`,
      );
    }

    assert(
      !FORBIDDEN.includes(node.kind),
      `${file} exposes ${ts.SyntaxKind[node.kind]}`,
    );
    ts.forEachChild(node, visit);
  };

  visit(source);
};

try {
  mkdirSync(artifacts, { recursive: true });
  run("pnpm", ["build"], workspace);

  const tarballs = packages.map(({ directory, manifest }) => {
    const root = path.join(workspace, directory);

    // The first version is published by hand, and only this looks at it before.
    if (manifest.version !== "0.0.0") {
      assertReleasable({ directory, manifest });
    }

    run("pnpm", ["exec", "publint", "--strict", directory], workspace);

    const [packed] = JSON.parse(
      run(
        "npm",
        ["pack", "--ignore-scripts", "--json", "--pack-destination", artifacts],
        root,
      ),
    );

    const files = packed.files.map((file) => file.path);
    const skills = path.join(root, "skills");

    for (const required of [
      "README.md",
      "LICENSE",
      ...Object.values(manifest.exports).flatMap((entry) =>
        [entry.types, entry.import].map((file) => file.replace("./", "")),
      ),
      ...Object.values(manifest.bin ?? {}).map((file) =>
        file.replace("./", ""),
      ),
      ...(existsSync(skills) ? readdirSync(skills) : []).map(
        (name) => `skills/${name}/SKILL.md`,
      ),
      // What is built in goes out as a copy, and MIT asks for its notice in every copy.
      ...(files.some((file) => file.startsWith("dist/noon/"))
        ? ["dist/noon/LICENSE"]
        : []),
    ]) {
      assert(files.includes(required), `${manifest.name} ships no ${required}`);
    }

    // A page that links to something that is not in the package sends a reader, or an agent, nowhere.
    for (const page of ["README.md", "llms.txt"].filter((file) =>
      files.includes(file),
    )) {
      const text = readFileSync(path.join(root, page), "utf8");

      for (const [, target] of text.matchAll(/\]\((?!https?:|#)([^)#]+)/g)) {
        assert(
          files.includes(target),
          `${manifest.name}: ${page} links to ${target}, which is not in it`,
        );
      }
    }

    const shown = existsSync(path.join(root, "llms.txt"))
      ? readFileSync(path.join(root, "llms.txt"), "utf8")
      : null;

    for (const file of files) {
      assert(
        shown === null || !file.endsWith("/SKILL.md") || shown.includes(file),
        `${manifest.name}: llms.txt does not list ${file}`,
      );
    }

    assert.deepEqual(
      files.filter((file) =>
        /^src\/|\.(?:test|fixture|contracts)\.|\/(?:sample|contracts|oracles|races)\//.test(
          file,
        ),
      ),
      [],
      `${manifest.name} ships files that nobody needs`,
    );

    for (const field of ["dependencies", "optionalDependencies"]) {
      assert.equal(manifest[field], undefined, `${manifest.name} has ${field}`);
    }

    // The keyword is the promise of TanStack Intent that there is one.
    assert(
      !manifest.keywords?.includes("tanstack-intent") ||
        files.some((file) => file.endsWith("/SKILL.md")),
      `${manifest.name} promises skills and ships none`,
    );
    assert(
      manifest.scripts?.["lint:typescript"] !== undefined,
      `${manifest.name} has no lint:typescript, so nobody checks its types`,
    );

    for (const file of readdirSync(path.join(root, "dist"), {
      recursive: true,
    })) {
      const source = path.join(root, "dist", file);

      if (!/\.(?:js|d\.ts)$/.test(file)) {
        continue;
      }

      assert(
        // An example in a comment names files of the reader.
        !/^(?!\s*\*).*from\s+["']src\//m.test(readFileSync(source, "utf8")),
        `${file} kept the src alias`,
      );

      if (file.endsWith(".d.ts")) {
        verifyDeclaration(source);
      }
    }

    return path.join(artifacts, packed.filename);
  });

  writeFileSync(
    path.join(consumer, "package.json"),
    JSON.stringify({ name: "consumer", private: true, type: "module" }),
  );
  run("npm", [
    "install",
    "--offline",
    "--legacy-peer-deps",
    "--no-audit",
    "--no-fund",
    ...tarballs,
  ]);

  // What an app has installed next to an adapter. It comes from here, so that this check needs no network.
  for (const { directory, manifest } of packages) {
    for (const name of Object.keys({
      ...manifest.peerDependencies,
      ...manifest.devDependencies,
    })) {
      installFrom([directory, "."], name);
    }
  }

  cpSync(path.join(workspace, "scripts", "consumer"), consumer, {
    recursive: true,
  });

  // Every entry loads in a plain Node, also one that no app here uses.
  for (const { manifest } of packages) {
    for (const entry of Object.keys(manifest.exports)) {
      const specifier = path.posix.join(manifest.name, entry);

      run("node", ["--input-type=module", "-e", `import "${specifier}";`]);
    }
  }

  const apps = [
    {
      name: "app",
      // The core asks for nothing, so nothing is there.
      types: [],
      printed: { subjects: ["Hello from Ann"], code: "INVALID_DATA" },
    },
    // The types of the SDK need those of Node.
    { name: "email", types: ["node"], printed: { unsigned: 401 } },
    {
      name: "push",
      types: ["node"],
      printed: {
        phones: ["one", "two"],
        url: "https://acme.example/calls/1",
      },
    },
    {
      name: "sms",
      types: ["node"],
      // The types of Twilio need `@types/jsonwebtoken`, and do not bring it.
      skipLibCheck: true,
      printed: { sends: "function", unsigned: 401 },
    },
    { name: "alert", types: ["node"], printed: { outcome: "pending" } },
    {
      name: "spans",
      types: ["node"],
      printed: { spans: ["POST /pay", "pong post shop.paid"], traces: 1 },
    },
    {
      name: "chime",
      types: ["node"],
      printed: [{ type: "room", data: { id: "r1" } }],
    },
    {
      name: "screen",
      extension: "tsx",
      types: ["node", "react", "react-dom"],
      printed: {
        first: "<p>loading, loading</p>",
        settings: {
          all: { inbox: true },
          each: { chat: { written: { inbox: true } } },
        },
      },
    },
    {
      name: "effect",
      types: ["node"],
      printed: ["bob@acme.example: Hello from Ann"],
    },
    { name: "pong.config", types: [] },
  ];

  for (const name of [
    "@types/node",
    "@types/react",
    "@types/react-dom",
    "react-dom",
    "zod",
  ]) {
    installFrom(["."], name);
  }

  for (const { name, types, extension = "ts", skipLibCheck = false } of apps) {
    writeFileSync(
      path.join(consumer, `tsconfig.${name}.json`),
      JSON.stringify({
        compilerOptions: {
          strict: true,
          exactOptionalPropertyTypes: true,
          skipLibCheck,
          target: "es2022",
          module: "nodenext",
          lib: ["es2022", "dom"],
          jsx: "react-jsx",
          types,
        },
        files: [`${name}.${extension}`],
      }),
    );
  }

  for (const compiler of [
    "node_modules/.bin/tsc",
    "tools/typescript-7/node_modules/.bin/tsc",
  ]) {
    for (const { name, printed } of apps) {
      run(path.join(workspace, compiler), ["-p", `tsconfig.${name}.json`]);

      if (printed !== undefined) {
        assert.deepEqual(JSON.parse(run("node", [`${name}.js`])), printed);
      }
    }
  }

  // The command, as it is installed, with an app in TypeScript and without `tsx`.
  rmSync(path.join(consumer, "pong.config.js"));
  runPong({ given: ["check"], end: 1, says: "There is no pong.lock.json yet" });
  runPong({ given: ["check", "--update"], end: 0, says: "Commit it" });
  runPong({ given: ["check"], end: 0, says: "nothing breaks" });
  runPong({ given: ["preview", "--json"], end: 0, says: "Hello from Ann" });
  runPong({
    given: ["explain", "user:bob", "hello.greeted"],
    end: 1,
    says: "was never sent",
  });
  runPong({ given: ["chek"], end: 2, says: "There is no command" });

  const bundled = ["check", "--app", "bundled/app.ts"];

  writeFileSync(
    path.join(consumer, "tsconfig.json"),
    JSON.stringify({ compilerOptions: { paths: { "@/*": ["./bundled/*"] } } }),
  );
  runPong({ given: bundled, end: 2, says: "pnpm add -D tsx" });
  symlinkSync(
    realpathSync(path.join(workspace, "node_modules/tsx")),
    path.join(consumer, "node_modules/tsx"),
  );
  runPong({ given: bundled, end: 0, says: "nothing breaks" });

  await verifyStart();

  console.log(
    `${packages.length} packages: packed, installed, type-checked on TypeScript 6 and 7, and run on Node ${process.version}. The first example of the README shows its email.`,
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
