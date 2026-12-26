import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { workspace } from "./packages.mjs";

// Writes the reference of the documentation site from the types that ship. Nobody edits those pages, and git does not know them, so they cannot be old.

const output = path.join(workspace, "docs/reference/types");
const CORE = "packages/core/dist";

const PAGES = [
  {
    file: "pong",
    title: "@priemskiyyy/pong",
    says: "Everything that you import from the core.",
    entries: [`${CORE}/index.d.ts`],
    // What the two most important types hide behind their names.
    extra: [
      {
        name: "The options of `notification()`",
        says: "A notification, described once.",
        type: "NotificationOptions",
        file: `${CORE}/types/internal/NotificationOptions.d.ts`,
      },
      {
        name: "What `notify.chat.newMessage` can do",
        type: "Handle",
        file: `${CORE}/types/internal/Handle.d.ts`,
      },
    ],
  },
  {
    file: "development",
    title: "@priemskiyyy/pong/development",
    says: "The page that shows what would have been sent, and the preview.",
    entries: [`${CORE}/development.d.ts`],
    extra: [],
  },
  {
    file: "testing",
    title: "@priemskiyyy/pong/testing",
    says: "A world for your tests, and the checks for a store or a channel of your own.",
    entries: [`${CORE}/testing.d.ts`],
    extra: [],
  },
  {
    file: "effect",
    title: "@priemskiyyy/pong/effect",
    says: "The same words for an app with Effect 4.",
    entries: [
      `${CORE}/effect.d.ts`,
      "packages/adapters/postgres/dist/effect.d.ts",
    ],
    extra: [],
  },
  {
    file: "react",
    title: "@priemskiyyy/pong-react",
    says: "Hooks for the inbox and the settings.",
    entries: ["packages/react/dist/index.d.ts"],
    extra: [],
  },
  {
    file: "adapters",
    title: "The adapters",
    says: "Channels, the store for Postgres, and OpenTelemetry.",
    entries: [
      "postgres",
      "resend",
      "expo",
      "chime",
      "twilio",
      "slack",
      "opentelemetry",
    ].map((name) => `packages/adapters/${name}/dist/index.d.ts`),
    extra: [],
  },
];

const toFile = (file) => path.join(workspace, file);

const program = ts.createProgram({
  rootNames: PAGES.flatMap(({ entries, extra }) => [
    ...entries,
    ...extra.map(({ file }) => file),
  ]).map(toFile),
  options: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    skipLibCheck: true,
    noEmit: true,
    strict: true,
  },
});

const checker = program.getTypeChecker();

const listExports = (file) => {
  const source = program.getSourceFile(toFile(file));

  if (source === undefined) {
    throw new Error(`${file} is missing. Run "pnpm build" first`);
  }

  return checker
    .getExportsOfModule(checker.getSymbolAtLocation(source))
    .map((symbol) => {
      if (symbol.flags % (ts.SymbolFlags.Alias * 2) >= ts.SymbolFlags.Alias) {
        return { name: symbol.name, symbol: checker.getAliasedSymbol(symbol) };
      }

      return { name: symbol.name, symbol };
    });
};

const findType = ({ type, file }) =>
  listExports(file).find(({ name }) => name === type).symbol;

// Vue reads what stands in a page, so a bare bracket would be a tag.
const escape = (text) =>
  text
    .split(/(`[^`]*`)/)
    .map((part, index) => {
      if (index % 2 === 1) {
        return part;
      }

      return part.replaceAll("<", "&lt;").replaceAll("{{", "&#123;&#123;");
    })
    .join("");

const readComment = (symbol) =>
  escape(
    ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim(),
  );

const listExamples = (symbol) =>
  symbol
    .getJsDocTags(checker)
    .flatMap(({ name, text }) =>
      name === "example" ? [ts.displayPartsToString(text).trim()] : [],
    );

/** What it was declared as, without its comment and without `export`. */
const readDeclaration = (declaration) => {
  const statement = ts.isVariableDeclaration(declaration)
    ? declaration.parent.parent
    : declaration;

  return statement.getText().replace(/^export (?:declare )?/, "");
};

const listLiterals = (node) => {
  if (node === undefined) {
    return [];
  }

  if (ts.isTypeLiteralNode(node)) {
    return [node];
  }

  if (ts.isIntersectionTypeNode(node)) {
    return node.types.flatMap(listLiterals);
  }

  return [];
};

const listMembers = (declaration) => {
  if (ts.isClassDeclaration(declaration)) {
    return [...declaration.members];
  }

  if (ts.isTypeAliasDeclaration(declaration)) {
    return listLiterals(declaration.type).flatMap(({ members }) => [
      ...members,
    ]);
  }

  return [];
};

/** The fields that say something about themselves. */
const listFields = (declaration) =>
  listMembers(declaration).flatMap((member) => {
    const comment = ts
      .getJSDocCommentsAndTags(member)
      .map((doc) => ts.getTextOfJSDocComment(doc.comment) ?? "")
      .join(" ")
      .trim();

    if (comment === "") {
      return [];
    }

    const name = member.name?.getText() ?? "( )";
    const isOptional = member.questionToken !== undefined;

    return [
      { name: isOptional ? `${name}?` : name, says: comment.split("\n@")[0] },
    ];
  });

const toCell = (text) =>
  escape(text).replaceAll("|", "\\|").replaceAll(/\s+/g, " ");

const COMMENTS = /\/\*[\s\S]*?\*\/|\/\/.*$/gm;

const listUsed = ({ text, name, names }) => {
  const code = text.replaceAll(COMMENTS, "");

  return names.filter(
    (other) => other !== name && new RegExp(`\\b${other}\\b`).test(code),
  );
};

const writeEntry = ({
  name,
  title = `\`${name}\``,
  says = "",
  symbol,
  names,
}) => {
  const [declaration] = symbol.declarations;
  const text = readDeclaration(declaration);
  const fields = listFields(declaration);
  const used = listUsed({ text, name, names });
  const lines = [`### ${title}`, "", readComment(symbol) || says, ""];

  lines.push(...listExamples(symbol).flatMap((example) => [example, ""]));

  if (fields.length > 0) {
    lines.push(
      "| Field | What it does |",
      "| --- | --- |",
      ...fields.map(({ name, says }) => `| \`${name}\` | ${toCell(says)} |`),
      "",
    );
  }

  lines.push("::: details Its type", "```ts", text, "```", ":::", "");

  if (used.length > 0) {
    const links = used.map(
      (other) => `[\`${other}\`](#${other.toLowerCase()})`,
    );

    lines.push(`Uses ${links.join(", ")}.`, "");
  }

  return lines.join("\n");
};

const isType = ({ symbol }) =>
  symbol.declarations.every((declaration) =>
    ts.isTypeAliasDeclaration(declaration),
  );

rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });

const all = [];

for (const { file, title, says, entries, extra } of PAGES) {
  const exported = entries.flatMap(listExports);
  const names = exported.map(({ name }) => name);
  const values = exported.filter((entry) => !isType(entry));
  const types = exported.filter(isType);

  const sections = [
    {
      heading: "What you will look up most",
      list: extra.map((one) => ({
        name: one.type,
        title: one.name,
        says: one.says,
        symbol: findType(one),
      })),
    },
    { heading: "Functions and classes", list: values },
    { heading: "Types", list: types },
  ].flatMap(({ heading, list }) => {
    if (list.length === 0) {
      return [];
    }

    return [
      `## ${heading}`,
      ...list.map((entry) => writeEntry({ ...entry, names })),
    ];
  });

  writeFileSync(
    path.join(output, `${file}.md`),
    [
      "---",
      `description: "${says}"`,
      "editLink: false",
      "lastUpdated: false",
      "---",
      "",
      `# ${title}`,
      "",
      `${says} This page is made from the types that ship, each time the site is built.`,
      "",
      ...sections,
    ].join("\n"),
  );
  all.push(...exported);
}

const broken = all.flatMap(({ name, symbol }) =>
  listExamples(symbol).flatMap((example) => {
    const { diagnostics } = ts.transpileModule(
      example.replaceAll(/^```.*$/gm, ""),
      {
        fileName: "example.tsx",
        reportDiagnostics: true,
        compilerOptions: { jsx: ts.JsxEmit.Preserve },
      },
    );

    return diagnostics.map(
      ({ messageText }) =>
        `${name}: ${ts.flattenDiagnosticMessageText(messageText, " ")}`,
    );
  }),
);

if (broken.length > 0) {
  console.error(`These examples are no code:\n  ${broken.join("\n  ")}\n`);
  process.exit(1);
}

const undocumented = PAGES.flatMap(({ file }) =>
  [
    ...readFileSync(path.join(output, `${file}.md`), "utf8").matchAll(
      /^### (.+)\n\n\n/gm,
    ),
  ].map(([, name]) => `${file}: ${name}`),
);

if (undocumented.length > 0) {
  console.error(
    `Nobody says what these are:\n  ${undocumented.join("\n  ")}\n`,
  );
  process.exit(1);
}

console.log(`${all.length} names, on ${PAGES.length} pages.`);
