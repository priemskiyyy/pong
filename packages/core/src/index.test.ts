import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import * as development from "src/development";
import * as effect from "src/effect";
import * as pong from "src/index";
import * as testing from "src/testing";
import ts from "typescript";
import { expect, test } from "vitest";

const read = (file: string) => readFile(new URL(file, import.meta.url), "utf8");

/** The names of the files in a folder, without its folders and its tests. */
const listNames = (folder: string) =>
  readdirSync(new URL(folder, import.meta.url), {
    withFileTypes: true,
  }).flatMap((file) => {
    if (file.isDirectory() || file.name.includes(".test.")) {
      return [];
    }

    return [file.name.replace(".ts", "")];
  });

test.each([
  { entry: "./index.ts", folder: "./types" },
  { entry: "./effect.ts", folder: "./effect/types" },
])(
  "$entry exports every public type, and nothing internal",
  async ({ entry, folder }) => {
    const index = await read(entry);

    const exported = [...index.matchAll(/^export type \{ (\w+) \}/gm)].map(
      ([, name]) => name,
    );

    expect(new Set(exported)).toEqual(new Set(listNames(folder)));
    expect(index).not.toContain("/internal/");
  },
);

test("every public function is exported, and nothing else", () => {
  expect(new Set(Object.keys(pong))).toEqual(new Set(listNames("./utils")));
  expect(new Set(Object.keys(effect))).toEqual(
    new Set(listNames("./effect/utils")),
  );
  expect(Object.keys(testing).sort()).toEqual([
    "checkLock",
    "createTestPong",
    "testChannel",
    "testNotifications",
    "testStore",
  ]);
  expect(Object.keys(development).sort()).toEqual([
    "createPreview",
    "development",
  ]);
});

const isShipped = (file: string) =>
  /\.tsx?$/.test(file) &&
  !/(?:^|\/)(?:sample|contracts|oracles|races)\/|\.(?:test|fixture|contracts)\.|(?:^|\/)index\.ts$|^(?:testing|development|effect|cli)\.ts$/.test(
    file,
  );

/** The names that a file exports, once each: the overloads of one function are one name. */
const getExports = async (file: string) => {
  const source = ts.createSourceFile(
    file,
    await read(`./${file}`),
    ts.ScriptTarget.Latest,
    true,
  );

  const names = source.statements.flatMap((statement) => {
    const isExported =
      ts.canHaveModifiers(statement) &&
      ts
        .getModifiers(statement)
        ?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword) === true;

    if (!isExported) {
      return [];
    }

    if (ts.isVariableStatement(statement)) {
      return statement.declarationList.declarations.map(({ name }) =>
        name.getText(),
      );
    }

    if (
      ts.isTypeAliasDeclaration(statement) ||
      ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement)
    ) {
      return [statement.name?.text ?? "default"];
    }

    return ["something else"];
  });

  return [...new Set(names)];
};

test("every file that ships exports one thing, with the name of the file", async () => {
  const files = readdirSync(new URL(".", import.meta.url), {
    recursive: true,
    encoding: "utf8",
  }).filter(isShipped);

  const found = await Promise.all(
    files.map(async (file) => [file, await getExports(file)]),
  );

  expect(files.length).toBeGreaterThan(100);
  expect(Object.fromEntries(found)).toEqual(
    Object.fromEntries(files.map((file) => [file, [path.parse(file).name]])),
  );
});
