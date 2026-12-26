import { channel, consent, entity, memory, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { none } from "src/laws/people.fixture";
import type { Answer } from "src/types/Answer";
import { expect, test } from "vitest";
import { z } from "zod";

/** A list that throws when somebody changes it. */
const freeze = <One>(...all: One[]) => {
  Object.freeze(all);

  return all;
};

test("no list of the app is ever changed, whatever Pong does with it: people, addresses, entities, an audience, testers and answers", async () => {
  const submitted = { status: "submitted" } satisfies Answer;
  const sent: string[][] = [];

  const page = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async () => submitted,
    batch: {
      max: 10,
      send: async ({ messages }) => {
        sent.push(messages.map(({ address }) => address));

        return freeze(...messages.map(() => submitted));
      },
    },
  });

  const [zoe, bob, ann] = ["zoe", "bob", "ann"].map((id) => ({
    id,
    locale: "en",
    zone: "UTC",
    addresses: { page: freeze(`${id} 2`, `${id} 1`, `${id} 2`) },
  }));

  if (zoe === undefined || bob === undefined || ann === undefined) {
    throw new Error("Nobody is there");
  }

  const crowd = freeze(zoe, bob, ann);

  const pong = new Pong({
    store: memory(),
    channels: { page },
    people: { user: async (_: string[]) => crowd },
    plugins: [consent({ url: "https://acme.example/leave" })],
    mode: { only: freeze({ user: zoe }, { user: ann }) },
  });

  const room = entity({
    id: z.string(),
    load: async () => freeze({ id: "b" }, { id: "a" }),
  });

  const opened = pong.notification({
    ...hello,
    data: { room },
    channels: { page: "now" },
  });

  const issue = pong.notification({
    ...hello,
    kind: "news",
    channels: { page: "now" },
  });

  const { notify, worker } = pong.serve({ a: { opened, issue } });

  await notify.a.opened({ to: crowd, room: { id: "a" } }, none);
  await worker.run();

  for (const to of crowd) {
    await notify.a.issue.prefer({ to, channels: { page: true } });
  }

  await notify.a.issue.broadcast(
    { n: 1 },
    {
      audience: async (after) => {
        if (after === null) {
          return crowd;
        }

        return freeze();
      },
      max: 10,
    },
  );
  await worker.run();

  const both = ["ann 1", "ann 2", "zoe 1", "zoe 2"];

  expect(sent.map((batch) => [...batch].sort())).toEqual([both, both]);
});
