const answering = "packages/core/src/engine/answering";
const remote = "packages/react/src/remote";
const responding = "laws/responding";
const inbox = "react/src/laws/inbox";
const settings = "react/src/laws/settings";
const person = "react/src/laws/person";
const waiting = "react/src/laws/waiting";
const strange = "react/src/laws/strange";

/** What somebody can get wrong between the server and the screens of the app. `noticed` lists the tests that have to see it. */
export const mutations = [
  {
    bug: "respond: whoever has signed in since then gets the change of the last person",
    file: `${answering}/answerOrder.ts`,
    before: "body.person !== me.badge",
    after: "body.person === undefined",
    noticed: [responding, person],
  },
  {
    bug: "respond: a form on another site can switch things off",
    file: `${answering}/answerOrder.ts`,
    before: '!JSON_TYPE.test(request.headers.get("content-type") ?? "")',
    after: "false",
    noticed: [responding],
  },
  {
    bug: "respond: no limit for a page of the inbox",
    file: `${answering}/readQuestion.ts`,
    before: "Math.min(max, MOST)",
    after: "max",
    noticed: [responding],
  },
  {
    bug: "respond: all read means also what the person could not see yet",
    file: `${answering}/readOrder.ts`,
    before: '  return { type: "seen", which, until: newest };',
    after: '  return { type: "seen", which, until: { id: newest.id && "" } };',
    noticed: [responding, inbox],
  },
  {
    bug: "respond: a switch for what is urgent",
    file: "packages/core/src/engine/person/isSwitchable.ts",
    before: ' && notification.kind !== "urgent"',
    after: "",
    noticed: [responding, settings],
  },
  {
    bug: "respond: the switches of a team on the screen of a person",
    file: "packages/core/src/engine/person/isSwitchable.ts",
    before: "notification.who === who && ",
    after: "",
    noticed: [responding, settings],
  },
  {
    bug: "respond: big switches for channels that never reach this person",
    file: "packages/core/src/engine/person/readSettings.ts",
    before: "[...switched].map(",
    after: "[...app.channels.keys()].map(",
    noticed: [responding, settings, "laws/people"],
  },
  {
    bug: "respond: an old app switches a name that is gone",
    file: `${answering}/readSwitches.ts`,
    before: "getToday(app, old)",
    after: "old",
    noticed: [responding],
  },
  {
    bug: "respond: a cache on the way keeps the inbox of a person",
    file: `${answering}/toResponse.ts`,
    before: '      "cache-control": "no-store",\n',
    after: "",
    noticed: [responding],
  },
  {
    bug: "respond: a switch that does nothing says that it is saved",
    file: `${answering}/obey.ts`,
    before:
      '!app.plugins.some(({ unlocks }) => unlocks?.type === "preferences")',
    after: "app.plugins.length < 0",
    noticed: [responding],
  },
  {
    bug: "respond: anybody marks a message of somebody else as seen",
    file: "packages/core/src/engine/person/findSeen.ts",
    before: "delivery?.person !== person || delivery.copy === null",
    after: "delivery === undefined || delivery.copy === null",
    noticed: [responding],
  },
  {
    bug: "hooks: an answer for the last person is shown to the next one",
    file: `${remote}/Copy.ts`,
    before: `  #drop = (state: Copied<Value>) => {
    this.#asks.done = this.#asks.last;`,
    after: "  #drop = (state: Copied<Value>) => {",
    noticed: [person],
  },
  {
    bug: "hooks: what the last person has tapped goes out for the next one",
    file: `${remote}/SettingsRemote.ts`,
    before: `    const waiting = this.#waiting;

    this.#waiting = [];
`,
    after: "    const waiting = this.#waiting;\n",
    noticed: [person],
  },
  {
    bug: "hooks: somebody else has signed in on another tab, and this one shows both",
    file: `${remote}/Session.ts`,
    before: "    if (this.#person === person) {",
    after: "    if (this.#person !== null) {",
    noticed: [person],
  },
  {
    bug: "hooks: a server that names somebody else each time is asked forever",
    file: `${remote}/Session.ts`,
    before: "const MOST_STRANGERS = 3;",
    after: "const MOST_STRANGERS = Infinity;",
    noticed: [person],
  },
  {
    bug: "hooks: reset() forgets the inbox and keeps the switches",
    file: `${remote}/SettingsRemote.ts`,
    before: "    session.add({ forget: this.#forget, fail: this.#fail });\n",
    after: "",
    noticed: [person],
  },
  {
    bug: "hooks: an answer from before a tap brings back what was there",
    file: `${remote}/Copy.ts`,
    before: `  change = (toNext: (known: Value) => Value) => {
    this.#asks.done = this.#asks.last;
`,
    after: "  change = (toNext: (known: Value) => Value) => {",
    noticed: [inbox, settings],
  },
  {
    bug: "hooks: an older answer replaces a newer one",
    file: `${remote}/Copy.ts`,
    before: "const isWanted = () => number > this.#asks.done;",
    after: "const isWanted = () => number > 0 && this.#asks.done >= 0;",
    noticed: [inbox],
  },
  {
    bug: "hooks: a refresh that fails takes the inbox away",
    file: `${remote}/Copy.ts`,
    before: `        number === this.#asks.last &&
        this.#state.status !== "ready"`,
    after: "        number === this.#asks.last",
    noticed: [inbox],
  },
  {
    bug: "hooks: StrictMode asks twice",
    file: `${remote}/Copy.ts`,
    before: "queueMicrotask(this.#leave)",
    after: "this.#leave()",
    noticed: [waiting],
  },
  {
    bug: "hooks: nobody looks any more, and it still asks",
    file: `${remote}/Copy.ts`,
    before: `    this.#stopWatching();
    this.#stopWatching = null;`,
    after: "",
    noticed: [inbox],
  },
  {
    bug: "hooks: one tap overtakes another",
    file: `${remote}/SettingsRemote.ts`,
    before: "if (this.#waiting.length === 1) {",
    after: "if (this.#waiting.length > 0) {",
    noticed: [settings],
  },
  {
    bug: "hooks: a switch that was not saved stays where it is",
    file: `${remote}/SettingsRemote.ts`,
    before: `      if (saved.status === "failed") {
        return known;
      }
`,
    after: "",
    noticed: [settings],
  },
  {
    bug: "hooks: the login page of a hotel counts as saved",
    file: `${remote}/Session.ts`,
    before: '!isRecord(value) || value.status !== "done"',
    after: "isRecord(value) && value.status === 404",
    noticed: [settings],
  },
  {
    bug: "hooks: a message is not marked as seen if its link opens another page",
    file: `${remote}/askServer.ts`,
    before: "keepalive: true",
    after: "keepalive: false",
    noticed: [inbox],
  },
  {
    bug: "hooks: the dot stays gone, although nobody was told",
    file: `${remote}/Inbox.ts`,
    before: `      if (!isSaved) {
        return known;
      }
`,
    after: "",
    noticed: [inbox],
  },
  {
    bug: "hooks: clearing says that everything was seen, also what is newer",
    file: `${remote}/markSeen.ts`,
    before: "later.filter((item) => item.seen === null).length",
    after: "0 * later.length",
    noticed: ["react/src/remote/markSeen"],
  },
  {
    bug: "hooks: an older page lands below the wrong message",
    file: `${remote}/Inbox.ts`,
    before: "this.#copy.read()?.items.at(-1)?.id !== last.id ||",
    after: "",
    noticed: [inbox],
  },
  {
    bug: "hooks: an older page forgets what was seen while it was on its way",
    file: `${remote}/Inbox.ts`,
    before: `!== last.id ||
        this.#changes !== changes`,
    after: "!== last.id",
    noticed: [inbox],
  },
  {
    bug: "hooks: a refresh throws the older pages away",
    file: `${remote}/joinPages.ts`,
    before: "if (older.length === 0) {",
    after: "if (older.length >= 0) {",
    noticed: [inbox],
  },
  {
    bug: "hooks: a request never ends",
    file: `${remote}/askServer.ts`,
    before: "Promise.race([ask(), tooLate])",
    after:
      "Promise.race([ask(), tooLate.catch(() => new Promise<never>(() => {}))])",
    noticed: [waiting],
  },
  {
    bug: "hooks: React Native has no document, and the app ends there",
    file: `${remote}/watchReturn.ts`,
    before: 'typeof document === "undefined"',
    after: "Math.random() > 1",
    noticed: [strange],
  },
  {
    bug: "hooks: a broken item breaks the screen",
    file: `${remote}/readInboxPage.ts`,
    before: `    if (item === null) {
      return null;
    }

    items.push(item);`,
    after: `    if (item !== null) {
      items.push(item);
    }`,
    noticed: [inbox],
  },
  {
    bug: "hooks: a list without a switch that both know",
    file: "packages/react/src/listSettings.ts",
    before: "if (isOn === undefined) {",
    after: "if (isOn !== true) {",
    noticed: [settings],
  },
  {
    bug: "hooks: somebody has signed out on another tab, and this one goes on showing their inbox",
    file: `${remote}/Session.ts`,
    before: "const SIGNED_OUT = [401, 403];",
    after: "const SIGNED_OUT = [0];",
    noticed: [person],
  },
  {
    bug: "hooks: a server that is down signs everybody out",
    file: `${remote}/Session.ts`,
    before: "if (SIGNED_OUT.includes(status) && isWanted()) {",
    after: "if (isWanted()) {",
    noticed: [person, inbox],
  },
  {
    bug: "hooks: the third person who signs in on another tab gets an error",
    file: `${remote}/Session.ts`,
    before: "if (!this.#isAskingAgain) {",
    after: "if (this.#strangers < 0) {",
    noticed: [person],
  },
  {
    bug: "hooks: a screen that opens after signing in again begins with the old failure",
    file: `${remote}/Copy.ts`,
    before: `    if (this.#stopWatching === null) {
      this.#drop({ status: "loading" });

      return;
    }

    this.#drop({ status: "failed"`,
    after: '    this.#drop({ status: "failed"',
    noticed: [person],
  },
  {
    bug: "hooks: after coming back, the older page loads forever",
    file: `${remote}/Copy.ts`,
    before: "    this.#options.clear?.();\n",
    after: "",
    noticed: [inbox],
  },
  {
    bug: "hooks: an older page throws the refresh away that brings the new message",
    file: `${remote}/Inbox.ts`,
    before: "this.#copy.extend((known)",
    after: "this.#copy.change((known)",
    noticed: [inbox],
  },
  {
    bug: "hooks: more dots than the red number says",
    file: `${remote}/joinPages.ts`,
    before: "if (left <= 0) {",
    after: "if (left < 0) {",
    noticed: [inbox],
  },
  {
    bug: "hooks: a dot stays that the server does not have, because nobody knows which one it is",
    file: `${remote}/joinPages.ts`,
    before: "if (countUnseen(older) > left) {",
    after: "if (countUnseen(older) > left + 1_000) {",
    noticed: [inbox],
  },
  {
    bug: "respond: the app of last month does not find its switch after a rename",
    file: `${answering}/listSwitches.ts`,
    before: "each: withOldNames(app, each)",
    after: "each",
    noticed: [responding],
  },
  {
    bug: "respond: the clock of another server puts a new message below one that was seen",
    file: "packages/core/src/engine/settling/putOnTop.ts",
    before: "Math.max(lifecycle.left, newest.lifecycle.left + 1)",
    after: "lifecycle.left",
    noticed: [responding],
  },
  {
    bug: "respond: two new messages at the same moment are both the newest",
    file: "packages/core/src/engine/settling/putOnTop.ts",
    before: "  await transaction.lock(getLeaveLock(delivery));\n",
    after: "",
    noticed: ["engine/settling/putOnTop"],
  },
];
