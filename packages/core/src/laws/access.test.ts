import { Grant, me, resource } from "@priemskiyyy/grant";
import { describeOutcome } from "src/development/page/describeOutcome";
import { hello } from "src/laws/hello.fixture";
import { bob, noon, none } from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import type { Permission } from "src/types/internal/Permission";
import { afterEach, expect, test, vi } from "vitest";

type File = {
  id: string;
  owner: string;
  team: string;
  isClosed: boolean;
  note: string;
  price: number;
};

/** The real one, so whatever it says differently in another version is noticed here. */
const grant = new Grant({
  resources: {
    file: resource<File>()({
      can: ["read", "change"],
      roles: {
        viewer: ["read"],
        author: { change: { owner: me, team: "t1" } },
        editor: ["read", "change"],
        owner: ["read", "change"],
      },
      never: { change: { closed: { isClosed: true } } },
      only: { note: { write: ["owner"] }, price: { write: ["owner"] } },
    }),
  },
});

const file: File = {
  id: "f1",
  owner: "ann",
  team: "t1",
  isClosed: false,
  note: "",
  price: 5,
};

const as = (role: string) =>
  grant.with({ who: { id: bob.id }, held: [{ role, on: "everywhere" }] }).file;

const notLoaded = grant.blank().file.read(file);

/** The one from the database came without two of the fields that the rule looks at. */
const notWhole = as("author").change(
  pretend({ ...file, owner: undefined, team: undefined }),
);

/** One notification, and somebody who answers for the rights. */
const startAsking = (answer: () => unknown) => {
  const access = vi.fn(() => pretend<Permission>(answer()));

  const shared = pong.notification({
    ...hello,
    access,
    channels: { push: "now" },
  });

  const { notify, advance, outbox, timeline } = createTestPong(
    pong.serve({ files: { shared } }),
    { now: noon, people: { user: [bob] } },
  );

  const findOutcome = async () => {
    const [found] = await notify.files.shared.explain({ to: bob, n: 1 });
    const last = found?.channels.push.at(-1);

    if (last === undefined) {
      throw new Error("Nobody sent it");
    }

    return last.outcome;
  };

  return {
    access,
    advance,
    outbox,
    timeline,
    findOutcome,
    send: () => notify.files.shared({ to: bob, n: 1 }, none),
  };
};

afterEach(() => {
  vi.restoreAllMocks();
});

test("a decision that says yes: it goes", async () => {
  const { send, advance, outbox } = startAsking(() => as("viewer").read(file));

  await send();
  await advance("1m");

  expect(outbox.push).toHaveLength(1);
});

test.each([
  {
    decision: as("viewer").change(file),
    words: "it takes the role author or editor or owner",
  },
  {
    decision: { status: "no", because: "role", needs: [] },
    words: "no role allows it",
  },
  {
    decision: as("author").change(file),
    words: "their role does not allow it for this one",
  },
  {
    decision: as("editor").change({ ...file, isClosed: true }),
    words: 'the rule "closed" forbids it',
  },
  {
    decision: as("editor").change(file, { fields: ["note", "price"] }),
    words: "it has note and price in it",
  },
])(
  "no, because of $decision.because: nothing is sent, and the history says why",
  async ({ decision, words }) => {
    const { send, advance, outbox, findOutcome, timeline } = startAsking(
      () => decision,
    );

    await send();
    await advance("1h");

    expect(outbox.push).toEqual([]);
    expect(await findOutcome()).toEqual({
      status: "dropped",
      by: "access",
      decision,
    });
    expect(await timeline()).toContain(`dropped by access: ${words}`);
    expect(describeOutcome(await findOutcome())).toBe(
      `Not sent: they are not allowed to see it, because ${words}`,
    );
  },
);

test.each([notLoaded, notWhole])(
  "nobody knows, because of the $because: it waits, and goes once somebody does",
  async (decision) => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    let answer: unknown = decision;

    const { send, advance, outbox, findOutcome } = startAsking(() => answer);

    await send();
    await advance("1m");

    expect(outbox.push).toEqual([]);
    expect(await findOutcome()).toMatchObject({ status: "pending" });

    answer = { status: "yes" };
    await advance("1m");

    expect(outbox.push).toHaveLength(1);
  },
);

test.each([
  {
    decision: notLoaded,
    words: "the rights of this person are not loaded",
  },
  {
    decision: notWhole,
    words: "it was asked about something without owner and team",
  },
])(
  "nobody ever knows: it ends like a check that throws, and says $words",
  async ({ decision, words }) => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const { access, send, advance, outbox, findOutcome, timeline } =
      startAsking(() => decision);

    await send();
    await advance("1d");

    expect(outbox.push).toEqual([]);
    expect(access).toHaveBeenCalledTimes(4);
    expect(await findOutcome()).toEqual({ status: "failed", reason: "threw" });
    expect(await timeline()).toContain(
      `threw Error: access does not know: ${words}`,
    );
  },
);

test.each([
  null,
  "yes",
  [],
  {},
  { status: "maybe" },
  { status: ["yes"] },
  { status: "no" },
  { status: "no", because: "weather" },
  { status: "no", because: "role", needs: "editor" },
  { status: "no", because: "never" },
  { status: "no", because: "field", fields: [1] },
])("what is no answer is closed: %j", async (answer) => {
  const { send, advance, outbox, findOutcome } = startAsking(() => answer);

  await send();
  await advance("1h");

  expect(outbox.push).toEqual([]);
  expect(await findOutcome()).toEqual({ status: "dropped", by: "access" });
});
