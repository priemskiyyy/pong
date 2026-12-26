import { HeldClock } from "src/engine/time/HeldClock";
import { workThrough } from "src/engine/values/workThrough";
import {
  channel,
  memory,
  plugin,
  Pong,
  preferences,
  secret,
  secrets,
} from "src/index";
import { hello } from "src/laws/hello.fixture";
import { noon } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { Nap } from "src/races/app/Nap";
import { ServerDatabase } from "src/races/app/ServerDatabase";
import { UserId } from "src/sample/ids/UserId";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import type { Answer } from "src/types/Answer";
import type { Duration } from "src/types/Duration";
import type { Outgoing } from "src/types/Outgoing";
import type { Rate } from "src/types/Rate";
import { z } from "zod";

type Letter = Outgoing<string, { title: string }>;

type Request = {
  /** What it was asked for: many at once, or one alone. */
  type: "batch" | "alone";
  key: string;
  /** To whom, and what it says. */
  letters: string[];
  minute: number;
};

type Said = (Answer | Error)[] | "taken" | "lost";

const DAY = 24 * 60;

const toPerson = (number: number) => ({ id: UserId.parse(`p${number}`) });

/** The one to whom something happens. */
export const second = toPerson(2);

const isTaken = (said: Answer | Error | undefined) =>
  said !== undefined && "status" in said && said.status === "submitted";

/** What a provider says that takes everything. */
export const accept = (): Answer => ({ status: "submitted" });

/** Two servers, and a provider that takes many letters in one request. Like Resend, it knows a key for a day, answers the same request like the first time, and refuses the same key with something else in it. */
export const startMailing = ({
  people = 3,
  max = 100,
  fits = () => true,
  idempotent = "1d",
  expires = "3d",
  rate,
  isLive = true,
  check = async () => true,
  answer = async ({ letters }) => letters.map(accept),
  open = async (sealed) => sealed,
}: {
  people?: number;
  max?: number;
  /** Which letters the provider takes in a batch. */
  fits?: (letter: Letter) => boolean;
  /** What the channel says about it. `never`: the provider knows no keys, and takes everything it gets. */
  idempotent?: Duration | "never";
  expires?: Duration;
  rate?: Rate;
  /** Without it, a stand-in takes the place of the provider, as in the tests of an app. */
  isLive?: boolean;
  /** What the app looks up before a letter leaves. */
  check?: (person: UserId, n: number) => Promise<boolean>;
  /** What the provider says about each letter. `taken` and `lost`: the connection broke, after or before it took them. */
  answer?: (request: Request, count: number) => Promise<Said>;
  /** Opens a secret again. */
  open?: (sealed: string) => Promise<string>;
} = {}) => {
  const clock = new HeldClock(new Date(noon));
  const database = new MemoryDatabase();
  const nap = new Nap();
  const requests: Request[] = [];

  const known = new Map<
    string,
    { body: string; minute: number; taken: Set<string> }
  >();

  const arrived = new Map<string, number>();
  const wrong: string[] = [];
  const ids: string[] = [];
  const heard: string[] = [];
  const thrown: string[] = [];
  let isDead = false;
  let failing = { label: "", left: 0 };
  let name = "Hello";

  const getMinute = () => (clock.now() - noon.getTime()) / 60_000;

  const take = async (type: Request["type"], key: string, given: Letter[]) => {
    const letters = given.map(
      ({ address, content }) => `${address}: ${content.title}`,
    );

    const request = { type, key, letters, minute: getMinute() };
    const old = known.get(key);

    const isKnown =
      idempotent !== "never" &&
      old !== undefined &&
      request.minute - old.minute < DAY;

    const body = letters.join();

    if (isKnown && old.body !== body) {
      wrong.push(`the same key ${key} with something else in it`);
    }

    requests.push(request);

    const said = await answer(request, requests.length);

    const taken = letters.filter(
      (_, index) =>
        said === "taken" || (said !== "lost" && isTaken(said[index])),
    );

    const before = isKnown ? old.taken : new Set<string>();

    for (const letter of taken) {
      if (!before.has(letter)) {
        arrived.set(letter, (arrived.get(letter) ?? 0) + 1);
      }
    }

    if (taken.length > 0) {
      known.set(key, {
        body,
        minute: isKnown ? old.minute : request.minute,
        taken: new Set([...before, ...taken]),
      });
    }

    if (said === "taken" || said === "lost") {
      throw new Error("The connection broke");
    }

    return said;
  };

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    secrets: "allowed",
    ...(idempotent !== "never" && { idempotent }),
    ...(rate !== undefined && { rate: { total: rate } }),
    send: async (letter) => {
      const [said = accept()] = await take("alone", letter.key, [letter]);

      if (said instanceof Error) {
        throw said;
      }

      return said;
    },
    batch: {
      max,
      fits,
      send: async ({ key, messages }) => take("batch", key, messages),
    },
  });

  const app = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    // Somebody listens, so that what the provider throws is not printed.
    plugins: [
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "outcome") {
            heard.push(`${event.to.id} ${event.outcome.status}`);
          }

          if (event.type === "threw") {
            thrown.push(`${event.to.id} ${event.error}`);
          }
        },
      }),
      secrets({ seal: async (plain) => plain, open }),
      preferences(),
    ],
    mode: "live",
  });

  const code = app.notification({
    ...hello,
    kind: "urgent",
    channels: { post: "now" },
  });

  const letter = app.notification({
    ...hello,
    relevant: ({ to, n }) => check(to.id, n),
    channels: { post: "now" },
    expires,
    content: () => ({ ...hello.content(), title: name }),
  });

  const hidden = app.notification({
    ...hello,
    data: { word: secret(z.string()) },
    channels: { post: { content: ({ word }) => ({ title: word }) } },
    expires: "3d",
  });

  /** Several of them are one letter. */
  const chat = app.notification({
    ...hello,
    relevant: ({ to, n }) => check(to.id, n),
    channels: { post: "now" },
    group: { by: () => "all", within: "5m" },
    content: ({ all }) => ({
      ...hello.content(),
      title: all.map(({ n }) => n).join("+"),
    }),
  });

  const everybody = Array.from({ length: people }, (_, index) =>
    toPerson(index + 1),
  );

  const start = (shared: MemoryDatabase) =>
    startWorld(app.serve({ a: { letter, code, hidden, chat } }), {
      clock,
      database: shared,
      people: { user: everybody.map(({ id }) => toPostUser(id)) },
      isLive,
      ids: {
        create: () => {
          const id = crypto.randomUUID();

          ids.push(id);

          return id;
        },
      },
    });

  const web = start(database);

  const worker = start(
    new ServerDatabase(database, async (label) => {
      await nap.pass();

      if (isDead) {
        throw new Error("This server is dead");
      }

      if (label !== failing.label) {
        return;
      }

      failing.left -= 1;

      if (failing.left === 0) {
        throw new Error("The database is away");
      }
    }),
  );

  return {
    web,
    worker,
    nap,
    clock,
    requests,
    everybody,
    letter: web.notify.a.letter,
    code: web.notify.a.code,
    /** What it says is sealed. */
    hidden: web.notify.a.hidden,
    chat: web.notify.a.chat,
    /** What a plugin heard about everybody. */
    heard,
    /** Which errors it heard, and whose message they were about. */
    thrown,
    /** What went wrong at the provider. */
    wrong,
    /** How often each letter arrived. */
    arrived: () => Object.fromEntries(arrived),
    /** What the letters say from now on. */
    rename: (next: string) => {
      name = next;
    },
    /** What the worker does next, it does not do any more. */
    die: () => {
      isDead = true;
    },
    /** The database of the worker is away once, at this statement. */
    fail: (label: string, count: number) => {
      failing = { label, left: count };
    },
    /** The database loses every batch, whoever waits for one. */
    loseBatches: () =>
      database.transaction(async ({ batches }) => {
        for (const id of ids) {
          await batches.remove(id);
        }
      }),
    /** Cleans up as after a long time, and says how many batches there were that nobody waited for. */
    cleanUp: async () => {
      const now = clock.now();

      const { batches } = await database.transaction((transaction) =>
        transaction.cleanUp({ now, messages: now + 1, keys: 0, max: 100 }),
      );

      return batches;
    },
    /** What the database still has about batches. */
    readBatches: () =>
      database.transaction(async ({ batches }) => {
        const found = await workThrough(ids, 1, batches.read);

        return found.flatMap((batch) => {
          if (batch === null) {
            return [];
          }

          return [batch.lifecycle];
        });
      }),
    /** Every outcome of one person so far, in short. */
    explain: async (id: UserId, which: "letter" | "hidden" = "letter") => {
      const { letter, hidden } = web.notify.a;

      const [found] =
        which === "letter"
          ? await letter.explain({ to: { id }, n: 1 })
          : await hidden.explain({ to: { id } });

      return (
        found?.channels.post.map(({ outcome }) =>
          [
            outcome.status,
            "by" in outcome ? outcome.by : "",
            "reason" in outcome ? outcome.reason : "",
          ]
            .filter((word) => word !== "")
            .join(" "),
        ) ?? []
      );
    },
  };
};
