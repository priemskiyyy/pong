import { compareTexts } from "src/engine/compareTexts";
import { HeldClock } from "src/engine/time/HeldClock";
import { channel, memory, plugin, Pong, preferences } from "src/index";
import { describeOutcome } from "src/laws/describeOutcome.fixture";
import { hello } from "src/laws/hello.fixture";
import { noon } from "src/laws/people.fixture";
import { Nap } from "src/races/app/Nap";
import { ServerDatabase } from "src/races/app/ServerDatabase";
import { UserId } from "src/sample/ids/UserId";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import type { Duration } from "src/types/Duration";
import type { Outgoing } from "src/types/Outgoing";
import type { Rate } from "src/types/Rate";
import type { Recipient } from "src/types/Recipient";
import { z } from "zod";

type Push = Outgoing<{ token: string }>;
type Request = { tokens: string[]; minute: number };
type Dead = { to: Recipient; channel: string; address: unknown };

/** What a provider says about one phone. `taken` and `lost`: the connection broke, after or before it took the push. */
type Said = Answer | "taken" | "lost";

export const toPerson = (name: string) => ({
  id: UserId.parse(name),
  locale: "en",
  zone: "UTC",
});

export const bob = toPerson("bob");

const taken: Answer = { status: "submitted" };

/** People with several phones each, and a provider that is asked about every one of them. */
export const startPhones = ({
  tokens = ["one", "two"],
  names = ["bob"],
  idempotent,
  batch,
  fits = () => true,
  rate,
  gone = async () => {},
  ...options
}: {
  /** The phones of everybody. */
  tokens?: string[];
  names?: string[];
  /** How long the provider remembers a key. Without it: not at all. */
  idempotent?: Duration;
  /** The most that it takes in one request, if it does that at all. */
  batch?: number;
  /** Which phones can be in a request with others. */
  fits?: (token: string) => boolean;
  rate?: Rate;
  /** What the app does with a dead one. */
  gone?: (dead: Dead, person: UserId) => Promise<void>;
  /** In milliseconds of the real clock. */
  patience?: number;
  /** Without it, a stand-in takes the place of the provider. */
  isLive?: boolean;
} = {}) => {
  const clock = new HeldClock(new Date(noon));
  const database = new MemoryDatabase();
  const nap = new Nap();
  const requests: Request[] = [];
  const arrived: string[] = [];
  const known = new Set<string>();
  const dead: Dead[] = [];
  const thrown: string[] = [];
  const phonesOf = new Map(names.map((name) => [name, tokens]));
  let answers: { [token: string]: Said | (() => Promise<Said>) } = {};
  let others: Said = taken;

  const getMinute = () => (clock.now() - noon.getTime()) / 60_000;

  const take = async ({ key, address }: Push): Promise<Answer<"webhook">> => {
    const { token } = address;
    const answer = answers[token] ?? others;
    const said = typeof answer === "function" ? await answer() : answer;

    const isTaken =
      said === "taken" || (said !== "lost" && said.status === "submitted");

    const isKnown = idempotent !== undefined && known.has(key);

    if (isTaken && !isKnown) {
      known.add(key);
      arrived.push(token);
    }

    if (said === "taken" || said === "lost") {
      throw new Error(`The connection broke for ${token}`);
    }

    if (said.status === "submitted") {
      return { status: "submitted", id: `id of ${token}` };
    }

    return said;
  };

  const ask = async (messages: Push[]) => {
    requests.push({
      tokens: messages.map(({ address }) => address.token),
      minute: getMinute(),
    });

    return Promise.all(messages.map(take));
  };

  const push = channel({
    address: z.object({ token: z.string() }),
    content: ({ title }) => ({ title }),
    confirms: "webhook",
    ...(idempotent !== undefined && { idempotent }),
    ...(rate !== undefined && { rate: { total: rate } }),
    ...(batch !== undefined && {
      batch: {
        max: batch,
        fits: ({ address }: Push) => fits(address.token),
        send: async ({ messages }: { messages: Push[] }) => ask(messages),
      },
    }),
    send: async (message) => {
      const [said] = await ask([message]);

      return said ?? { status: "rejected", reason: "refused" };
    },
  });

  const sms = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async () => ({ status: "submitted" }),
  });

  /** Whoever is read a second time can have other phones by then. */
  const toUser = (name: string) => ({
    ...toPerson(name),
    addresses: {
      get push() {
        return (phonesOf.get(name) ?? []).map((token) => ({
          token: names.length === 1 ? token : `${name} ${token}`,
        }));
      },
      sms: `+49 ${name}`,
    },
    async gone(one: Dead) {
      dead.push(one);
      await gone(one, this.id);
    },
  });

  const pong = new Pong({
    store: memory(),
    channels: { push, sms },
    people: {
      user: async (ids: UserId[]) => ids.map((id) => toUser(`${id}`)),
    },
    plugins: [
      preferences(),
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
    channels: { push: "now", sms: { unless: "push" } },
  });

  const world = startWorld(pong.serve({ a: { call } }), {
    ...options,
    clock,
    isLive: options.isLive ?? true,
    database: new ServerDatabase(database, () => nap.pass()),
    people: { user: names.map(toUser) },
  });

  return {
    ...world,
    call: world.notify.a.call,
    /** Sleeps before a statement of the database. */
    nap,
    /** What the provider was asked about, and when. */
    requests,
    /** The phones of each request. Those that went out at the same time have no order. */
    listRequests: () =>
      requests
        .map(({ tokens: asked }) => [...asked].sort())
        .sort((one, other) => compareTexts(one.join(), other.join())),
    /** The phones that rang. */
    arrived,
    /** What the app heard about dead ones. */
    dead,
    thrown,
    /** What the provider says from now on, about these phones and about all others. */
    answerWith: (next: typeof answers, rest: Said = taken) => {
      answers = next;
      others = rest;
    },
    /** The phones of everybody, or of one person, from now on. */
    setTokens: (next: string[], ...only: string[]) => {
      for (const name of only.length === 0 ? names : only) {
        phonesOf.set(name, next);
      }
    },
    /** Everything that the database still has about deliveries. */
    readDeliveries: async () =>
      database.transaction(async ({ messages, deliveries }) => {
        const sent = await messages.find({
          names: null,
          person: null,
          data: {},
        });

        return JSON.stringify(
          await deliveries.withMessages(sent.map(({ id }) => id)),
        );
      }),
    /** Every outcome of one message so far, in short. */
    explain: async (to = bob, n = 1) => {
      const [found] = await world.notify.a.call.explain({ to, n });

      const describe = (channel: "push" | "sms") =>
        found?.channels[channel].map(({ outcome }) =>
          describeOutcome(outcome),
        ) ?? [];

      return { push: describe("push"), sms: describe("sms") };
    },
  };
};
