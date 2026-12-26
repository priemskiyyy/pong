import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong } from "src/index";
import type { Confirmation } from "src/index";
import { describeOutcome } from "src/laws/describeOutcome.fixture";
import { hello } from "src/laws/hello.fixture";
import { noon } from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { UserId } from "src/sample/ids/UserId";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import type { Duration } from "src/types/Duration";
import { z } from "zod";

const MANY = 1000;

type Receipts = { id: string; confirmation: Confirmation | null }[];

const toPerson = (name: string) => ({
  id: UserId.parse(name),
  locale: "en",
  zone: "UTC",
});

export const bob = toPerson("bob");
export const ann = toPerson("ann");

/** A provider like Expo: it takes a push at once, and has a receipt for whoever asks later. Two servers may do that. */
export const startReceipts = ({
  after = "15m",
  tokens = ["one"],
  isNameless = false,
  isMany = false,
  ...options
}: {
  after?: Duration;
  tokens?: string[];
  /** It answers without an id. */
  isNameless?: boolean;
  /** Its ids are numbers, because everybody gets more than one. */
  isMany?: boolean;
  /** In milliseconds of the real clock. */
  patience?: number;
  /** Without it, a stand-in takes the place of the provider. */
  isLive?: boolean;
} = {}) => {
  const clock = new HeldClock(new Date(noon));
  const database = new MemoryDatabase();
  const asked: { ids: string[]; minute: number }[] = [];
  const dead: unknown[] = [];
  const thrown: string[] = [];

  let sent = 0;

  let check = async (ids: string[]): Promise<Receipts> =>
    ids.map((id) => ({ id, confirmation: { status: "delivered" } }));

  const push = channel({
    address: z.object({ token: z.string() }),
    content: ({ title }) => ({ title }),
    send: async ({ address: { token } }) => {
      sent += 1;

      if (isNameless) {
        return pretend({ status: "submitted" });
      }

      return { status: "submitted", id: isMany ? `${sent}` : `id of ${token}` };
    },
    confirms: {
      after,
      check: async (messages) => {
        const ids = messages.map(({ id }) => id).sort();

        asked.push({ ids, minute: (clock.now() - noon.getTime()) / 60_000 });

        // Somebody who asks for ever would need all the memory of this process, and never let a test end.
        if (asked.length > MANY) {
          await new Promise(() => {});
        }

        return check(ids);
      },
    },
  });

  const sms = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async () => ({ status: "submitted" }),
  });

  const toUser = (name: string) => ({
    ...toPerson(name),
    addresses: {
      push: tokens.map((token) => ({ token: `${name} ${token}` })),
      sms: name,
    },
    gone: ({ address }: { address: unknown }) => {
      dead.push(address);
    },
  });

  const pong = new Pong({
    store: memory(),
    channels: { push, sms },
    people: { user: async (ids: UserId[]) => ids.map((id) => toUser(`${id}`)) },
    plugins: [
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "threw") {
            thrown.push(`${event.error}`);
          }
        },
      }),
    ],
    mode: "live",
  });

  const call = pong.notification({
    ...hello,
    expires: "7d",
    channels: { push: "now", sms: { unless: "push" } },
  });

  const start = () =>
    startWorld(pong.serve({ a: { call } }), {
      ...options,
      clock,
      database,
      isLive: options.isLive ?? true,
      people: { user: ["bob", "ann"].map(toUser) },
    });

  const world = start();

  return {
    ...world,
    call: world.notify.a.call,
    /** Another server on the same database. */
    other: start(),
    /** Which receipts somebody asked for, and when. */
    asked,
    listMinutes: () => asked.map(({ minute }) => minute),
    /** What the app heard about dead addresses. */
    dead,
    thrown,
    /** What the provider answers from now on. */
    answerWith: (next: typeof check) => {
      check = next;
    },
    /** How it stands on both channels, in short. */
    explain: async (to = bob) => {
      const [found] = await world.notify.a.call.explain({ to, n: 1 });

      const describe = (channel: "push" | "sms") =>
        describeOutcome(found?.channels[channel].at(-1)?.outcome);

      return { push: describe("push"), sms: describe("sms") };
    },
  };
};
