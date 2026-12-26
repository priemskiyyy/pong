const chime = "packages/adapters/chime/src";
const expo = "packages/adapters/expo/src";
const delivering = "packages/core/src/engine/delivering";
const reading = "adapters/chime/src/reading";
const contract = "adapters/chime/src/conformance";
const opening = "laws/opening";

/** What somebody can get wrong between a page of the app and the push that opens it. `noticed` lists the tests that have to see it. */
export const mutations = [
  {
    bug: "chime: the app cannot tell two pushes apart",
    file: `${chime}/writeEnvelope.ts`,
    before: "event: { id: key }",
    after: "event: { id: type }",
    noticed: [reading],
  },
  {
    bug: "chime: the app does not know that a push is over",
    file: `${chime}/writeEnvelope.ts`,
    before: "expires: { at: expires.getTime() }",
    after: "",
    noticed: [reading],
  },
  {
    bug: "chime: a page that is too long goes out, and the app cannot read it",
    file: `${chime}/writeEnvelope.ts`,
    before: "    return null;",
    after: '    return "{}";',
    noticed: [reading],
  },
  {
    bug: "chime: news without a way out",
    file: `${chime}/chime.ts`,
    before: "message.unsubscribe !== null &&",
    after: "message.unsubscribe === null &&",
    noticed: [reading],
  },
  {
    bug: "chime: the app looks for the page at another place",
    file: `${chime}/chime.ts`,
    before: "chime: envelope",
    after: "page: envelope",
    noticed: [reading],
  },
  {
    bug: "chime: words and page together are more than 4 KiB",
    file: `${expo}/sending/toPush.ts`,
    before: "Math.min(BODY, left)",
    after: "BODY",
    noticed: [reading],
  },
  {
    bug: "chime: a push that no app could read goes to Expo",
    file: `${expo}/sending/preparePush.ts`,
    before: `    if (data === null) {
      return REFUSED;
    }

    return toPush(message, data)`,
    after: "    return toPush(message, data ?? {})",
    noticed: [reading],
  },
  {
    bug: "chime: the answer to a batch belongs to somebody else",
    file: `${expo}/sending/sendPushes.ts`,
    before: "answers.get(push)",
    after: "[...answers.values()].at(-1)",
    noticed: [contract, "adapters/expo/src/sending/sending"],
  },
  {
    bug: "opens: the members of a room leave the server",
    file: `${delivering}/readOpened.ts`,
    before: "toJson(pickTaken(opens.data, taken.value))",
    after: "toJson(opens.data)",
    noticed: [opening, reading],
  },
  {
    bug: "opens: only the first level of a page is cut to what it needs",
    file: `${delivering}/pickTaken.ts`,
    before: "return [[key, pickTaken(given[key], parsed[key])]];",
    after: "return [[key, given[key]]];",
    noticed: [opening],
  },
  {
    bug: "opens: a list in a page carries everything",
    file: `${delivering}/pickTaken.ts`,
    before: "given.map((one, index) => pickTaken(one, parsed[index]))",
    after: "given",
    noticed: [opening],
  },
  {
    bug: "opens: the phone gets what came out of the schema, and cannot read it again",
    file: `${delivering}/pickTaken.ts`,
    before: "const json = toJson(given);",
    after: "const json = toJson(parsed);",
    noticed: [opening],
  },
  {
    bug: "opens: what a schema turned into something else leaves as a whole",
    file: `${delivering}/pickTaken.ts`,
    before: "    return null;",
    after: "    return given;",
    noticed: [opening],
  },
  {
    bug: "opens: a page that no phone can open goes out",
    file: `${delivering}/readOpened.ts`,
    before: 'arrived.status === "invalid" ||',
    after: "",
    noticed: [opening],
  },
  {
    bug: "opens: a schema that gives fields other names loses them on the phone",
    file: `${delivering}/readOpened.ts`,
    before:
      "listFields(arrived.value).join() !== listFields(taken.value).join()",
    after: "false",
    noticed: [opening],
  },
  {
    bug: "opens: a page that its own schema refuses goes out",
    file: `${delivering}/readOpened.ts`,
    before: 'if (taken.status === "invalid") {',
    after: 'if (taken.status === "invalid" && type === "") {',
    noticed: [opening],
  },
  {
    bug: "opens: a push with words of its own opens nothing",
    file: `${delivering}/writeContent.ts`,
    before: "if (!opensPage && (!isInbox || copy !== null)) {",
    after: "if (!isInbox || copy !== null) {",
    noticed: [opening],
  },
  {
    bug: "opens: the row of a library leaves as a whole",
    file: `${delivering}/pickTaken.ts`,
    before: "if (isRecord(given) && isPlainObject(parsed)) {",
    after: "if (isPlainObject(given) && isPlainObject(parsed)) {",
    noticed: [opening],
  },
  {
    bug: "opens: a schema takes the first of a list, and all of it leaves",
    file: `${delivering}/pickTaken.ts`,
    before: "isList(parsed) && given.length === parsed.length",
    after: "isList(parsed)",
    noticed: [opening],
  },
  {
    bug: "opens: a schema that hands on what it does not know empties the whole room",
    file: `${delivering}/readOpened.ts`,
    before: "if (await handsOnMore(schema, data)) {",
    after: 'if (type === "") {',
    noticed: [opening],
  },
  {
    bug: "opens: only the first object of a page is asked what it hands on",
    file: `${delivering}/hasUnknown.ts`,
    before: "(NAME in parsed || Object.values(parsed).some(hasUnknown))",
    after: "NAME in parsed",
    noticed: [opening],
  },
  {
    bug: "opens: a phone has to wait for the check of a page, and cannot",
    file: `${delivering}/readOpened.ts`,
    before: "if (answer instanceof Promise) {",
    after: 'if (answer instanceof Promise && type === "") {',
    noticed: [opening],
  },
];
