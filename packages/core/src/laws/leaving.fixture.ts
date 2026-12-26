import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, noon } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import type { Duration } from "src/types/Duration";
import { z } from "zod";

/** Two servers and one provider, whose answer the test writes: whatever happens in there happens while the request is on its way. */
export const startLeaving = (
  answer: (attempt: number) => Promise<Answer<"webhook">>,
  /** For how long the provider knows a key again. */
  { idempotent = "1m" }: { idempotent?: Duration } = {},
) => {
  const requests: { key: string; title: string }[] = [];
  const clock = new HeldClock(new Date(noon));
  const database = new MemoryDatabase();

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    idempotent,
    confirms: "webhook",
    send: async ({ key, content }) => {
      requests.push({ key, title: content.title });

      return answer(requests.length);
    },
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    // Somebody listens, so that what the provider throws is not printed.
    plugins: [plugin({ name: "listening", after: () => {} })],
    mode: "live",
  });

  // 2.1 and 2.2 are of one group.
  const letter = app.notification({
    ...hello,
    channels: { post: "now" },
    group: { by: ({ n }) => Math.floor(n), within: "5m" },
    expires: "1d",
  });

  const start = () =>
    startWorld(app.serve({ a: { letter } }), {
      clock,
      database,
      people: { user: [toPostUser(bob.id)] },
      isLive: true,
    });

  const one = start();
  const other = start();
  const { letter: handle } = one.notify.a;

  return {
    one,
    other,
    clock,
    requests,
    letter: handle,
    /** Every outcome so far, in short. */
    explain: async (which: { to: { id: typeof bob.id }; n: number }) => {
      const [found] = await handle.explain(which);

      return found?.channels.post.map(({ outcome }) => outcome) ?? [];
    },
  };
};
