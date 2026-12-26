import { memory, Pong } from "src/index";
import { describeOutcome } from "src/laws/describeOutcome.fixture";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { channels } from "src/sample/channels";
import { people } from "src/sample/people";
import { createTestPong } from "src/testing/createTestPong";
import { expect, test } from "vitest";

/** An app in which nobody can switch anything off, because it has no `preferences()`. */
const startWithoutSwitches = () => {
  const plain = new Pong({
    store: memory(),
    channels,
    people,
    plugins: [],
    mode: "live",
  });

  const note = plain.notification({
    ...hello,
    channels: { email: "now", sms: { unless: "email" } },
  });

  const other = plain.notification({ ...hello, channels: { email: "now" } });

  const alarm = plain.notification({
    ...hello,
    kind: "urgent",
    channels: { email: "now" },
  });

  const world = createTestPong(plain.serve({ a: { note, other, alarm } }), {
    now: noon,
    people: { user: [bob] },
  });

  const complainAbout = async (index: number) =>
    world.confirm.email(
      { id: `${world.outbox.email[index]?.id}` },
      { status: "complained" },
    );

  return { ...world, ...world.notify.a, complainAbout };
};

const once = { to: bob, n: 1 };
const again = { to: bob, n: 2 };

test("without preferences(), a complaint is a no as well: the next one does not go, and the channel after it does", async () => {
  const { note, advance, outbox, complainAbout } = startWithoutSwitches();

  await note(once, none);
  await advance("1m");
  await complainAbout(0);
  await note(again, none);
  await advance("1h");

  expect(outbox.email).toHaveLength(1);
  expect(outbox.sms).toHaveLength(1);

  const [found] = await note.explain(again);

  expect(describeOutcome(found?.channels.email.at(-1)?.outcome)).toBe(
    "failed unwanted",
  );
});

test("without preferences(), a complaint is about one notification, and not about what is urgent", async () => {
  const { note, other, alarm, advance, outbox, complainAbout } =
    startWithoutSwitches();

  await alarm(once, none);
  await advance("1m");
  await complainAbout(0);
  await note(once, none);
  await other(once, none);
  await alarm(again, none);
  await advance("1h");

  expect(outbox.email).toHaveLength(4);
});

test("without preferences(), a plan knows of the complaint", async () => {
  const { note, advance, complainAbout } = startWithoutSwitches();

  await note(once, none);
  await advance("1m");
  await complainAbout(0);

  expect(await note.plan(again)).toMatchObject({
    channels: {
      email: { outcome: { status: "failed", reason: "unwanted" } },
      sms: { outcome: { status: "submitted" } },
    },
  });
});
