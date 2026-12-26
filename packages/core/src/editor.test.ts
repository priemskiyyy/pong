import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { expect, test, vi } from "vitest";

// A type can be right and still leave an editor with nothing to offer, and no compiler says so.

// The first question compiles the whole package.
vi.setConfig({ testTimeout: 60_000 });

const root = fileURLToPath(new URL("..", import.meta.url));
const file = path.join(root, "src/editor-probe.ts");
const CURSOR = "|";

const HEAD = `import { app, message, notification, room } from "src/sample/pong";
import { notify, served } from "src/sample/server";
import { given } from "src/contracts/given.fixture";
const { bob } = given;
const content = () => ({ title: "", text: "", opens: app.signIn({}) });
`;

const { fileNames, options } = ts.parseJsonConfigFileContent(
  ts.readConfigFile(path.join(root, "tsconfig.json"), (name) =>
    ts.sys.readFile(name),
  ).config,
  ts.sys,
  root,
);

let probe = "";
let version = 0;

const service = ts.createLanguageService({
  readFile: (name) => ts.sys.readFile(name),
  readDirectory: (...given) => ts.sys.readDirectory(...given),
  directoryExists: (name) => ts.sys.directoryExists(name),
  getDirectories: (name) => ts.sys.getDirectories(name),
  getScriptFileNames: () => [...fileNames, file],
  getScriptVersion: (name) => {
    if (name === file) {
      return `${version}`;
    }

    return "0";
  },
  getScriptSnapshot: (name) => {
    const text = name === file ? probe : ts.sys.readFile(name);

    if (text === undefined) {
      return undefined;
    }

    return ts.ScriptSnapshot.fromString(text);
  },
  getCurrentDirectory: () => root,
  getCompilationSettings: () => options,
  getDefaultLibFileName: (given) => ts.getDefaultLibFilePath(given),
  fileExists: (name) => name === file || ts.sys.fileExists(name),
});

const open = (code: string) => {
  probe = `${HEAD}${code.replace(CURSOR, "")}`;
  version += 1;

  return HEAD.length + code.indexOf(CURSOR);
};

const offer = (code: string) => {
  const found = service.getCompletionsAtPosition(file, open(code), {});

  return new Set(found?.entries.map(({ name }) => name));
};

const hover = (code: string) => {
  const found = service.getQuickInfoAtPosition(file, open(code));

  return ts.displayPartsToString(found?.displayParts);
};

const describe = (fields: string) =>
  `notification({ data: { message, room }, access: "everyone", content, ${fields} });`;

test("an editor offers what can be written, and nothing else", () => {
  expect({
    kind: offer(describe('kind: "|", to: "user", channels: { push: "now" }')),
    to: offer(describe('kind: "activity", to: "|", channels: {}')),
    channel: offer(describe('kind: "activity", to: "user", channels: { | }')),
    time: offer(
      describe('kind: "activity", to: "user", channels: { push: "|" }'),
    ),
    unless: offer(
      describe(
        'kind: "activity", to: "user", channels: { push: "now", sms: { unless: "|" } }',
      ),
    ),
    data: offer(
      describe(
        'kind: "activity", to: "user", channels: { push: "now" }, relevant: (given) => given.|',
      ),
    ),
    sent: offer('notify.chat.newMessage({ | }, { tx: "none" });'),
    options: offer("notify.chat.newMessage({}, { | });"),
    seen: offer("notify.chat.newMessage.seen({ to: bob, | });"),
    cancel: offer("notify.chat.newMessage.cancel({ | });"),
    prefer: offer(
      "notify.chat.newMessage.prefer({ to: bob, channels: { | } });",
    ),
    person: offer("served.person({ user: bob }).|"),
    switches: offer("served.person({ user: bob }).prefer({ | });"),
  }).toEqual({
    kind: new Set(["activity", "news", "urgent"]),
    to: new Set(["guest", "team", "user"]),
    channel: new Set(["email", "inbox", "push", "slack", "sms"]),
    time: new Set(["now"]),
    unless: new Set(["push", "seen"]),
    data: new Set(["message", "now", "room", "to"]),
    sent: new Set(["message", "room", "to"]),
    options: new Set(["at", "only", "tx"]),
    seen: new Set(["message", "room"]),
    cancel: new Set(["message", "room", "to"]),
    prefer: new Set(["email", "inbox", "push"]),
    person: new Set(["forget", "inbox", "prefer", "seen", "settings"]),
    switches: new Set(["email", "inbox", "push", "sms"]),
  });
});

test("a hover shows what to pass, and not how Pong keeps it", () => {
  const hovers = [
    "notify.chat.newMessage.se|en",
    "notify.chat.newMessage.can|cel",
    "notify.chat.newMessage.exp|lain",
    "notify.chat.newMessage.pre|fer",
    "const { ea|ch } = await served.person({ user: bob }).settings();",
    "const { al|l } = await served.person({ user: bob }).settings();",
  ].map(hover);

  for (const text of hovers) {
    expect(text).toMatch(/^(?:\(property\)|const) \w+: /);
    expect(text).not.toMatch(
      /~pong|\bread:|\bany\b|Flat<|SomeOf<|SettingsOf<|Addressee</,
    );
  }
});
