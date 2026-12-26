import { Context, Data, Effect, Layer, Schema } from "effect";
import { given } from "src/contracts/given.fixture";
import { literal } from "src/contracts/literal.fixture";
import { Notify } from "src/effect/sample/Notify";
import type {
  Access,
  Messages,
  Rooms,
  Users,
} from "src/effect/sample/Services";
import type { NeedsOf } from "src/effect/types/internal/NeedsOf";
import { entity } from "src/effect/utils/entity";
import { plugin } from "src/effect/utils/plugin";
import { Pong } from "src/effect/utils/Pong";
import type { PongFailure } from "src/effect/utils/PongFailure";
import type { PongStore } from "src/effect/utils/PongStore";
import { secret } from "src/effect/utils/secret";
import {
  consent,
  link,
  memory,
  Pong as PlainPong,
  preferences,
  secrets,
} from "src/index";
import { channels } from "src/sample/channels";
import type { UserId } from "src/sample/ids/UserId";
import { vault } from "src/sample/vault";
import type { Moment } from "src/types/Moment";
import { expectTypeOf } from "vitest";

const { bob, room, message } = given;

class Directory extends Context.Service<
  Directory,
  { zone: Effect.Effect<string> }
>()("Directory") {}

class Tokens extends Context.Service<Tokens, { remove: Effect.Effect<void> }>()(
  "Tokens",
) {}

class Words extends Context.Service<Words, { short: Effect.Effect<string> }>()(
  "Words",
) {}

class Prices extends Context.Service<
  Prices,
  { today: Effect.Effect<string> }
>()("Prices") {}

class Metrics extends Context.Service<
  Metrics,
  { count: (what: string) => Effect.Effect<void> }
>()("Metrics") {}

class Flags extends Context.Service<Flags, { isOn: Effect.Effect<boolean> }>()(
  "Flags",
) {}

class Weather extends Data.TaggedError("Weather")<{ day: string }> {}

const pong = new Pong({
  channels: { sms: channels.sms, inbox: channels.inbox },
  people: {
    user: (ids: UserId[]) =>
      Directory.use((directory) => directory.zone).pipe(
        Effect.map((zone) =>
          ids.map((id) => ({
            id,
            locale: "en",
            zone,
            addresses: { sms: null, inbox: id },
            gone: () => Tokens.use((tokens) => tokens.remove),
          })),
        ),
      ),
  },
  plugins: [
    preferences(),
    consent({ url: "https://acme.example" }),
    secrets(vault),
  ],
  mode: "live",
});

const base = literal({
  to: "user",
  access: "everyone",
  content: () => ({
    title: "",
    text: "",
    opens: link("https://acme.example"),
  }),
});

const prices = pong.notification({
  ...base,
  kind: "news",
  data: { day: Schema.DateFromString },
  // Each channel asks somebody else.
  channels: {
    sms: {
      content: () =>
        Words.use((words) => words.short).pipe(
          Effect.map((text) => ({ text })),
        ),
    },
    inbox: {
      content: () =>
        Prices.use((prices) => prices.today).pipe(
          Effect.map((title) => ({ title, text: "", link: "" })),
        ),
    },
  },
});

const alarm = pong.notification({
  ...base,
  kind: "urgent",
  data: { code: secret(Schema.String) },
  channels: { sms: { content: ({ code }) => ({ text: code }) } },
});

class Own extends pong.Service<Own>()("Own", { a: { prices, alarm } }) {}

type NeedsOfCall<Call extends (...args: never[]) => unknown> = Effect.Services<
  Extract<ReturnType<Call>, Effect.Effect<unknown, unknown, unknown>>
>;

const day = new Date();

export const verifyNeeds = () => {
  expectTypeOf<NeedsOf<{ prices: typeof prices }>>().toEqualTypeOf<
    Directory | Tokens | Words | Prices
  >();
  expectTypeOf<NeedsOf<{ alarm: typeof alarm }>>().toEqualTypeOf<
    Directory | Tokens
  >();
  expectTypeOf<
    Layer.Services<(typeof Own)["layer"]>
  >().toEqualTypeOf<PongStore>();
  expectTypeOf<Effect.Services<(typeof Own)["runWorker"]>>().toEqualTypeOf<
    PongStore | Directory | Tokens | Words | Prices
  >();
  expectTypeOf<NeedsOfCall<(typeof Own)["confirm"]["sms"]>>().toEqualTypeOf<
    PongStore | Directory | Tokens
  >();
  expectTypeOf<
    NeedsOfCall<(typeof Own)["respond"]>
  >().toEqualTypeOf<PongStore>();
};

/** A send asks nobody. But nine o'clock is another moment for everybody, so that one asks where they are. */
export const verifyTimes = () => {
  const send = Own.use((own) => own.a.prices({ to: bob, day }));

  const later = Own.use((own) =>
    own.a.prices({ to: bob, day }, { at: new Date(), only: ["sms"] }),
  );

  const morning = Own.use((own) =>
    own.a.prices({ to: bob, day }, { at: { next: "09:00" } }),
  );

  const appointment = Own.use((own) =>
    own.a.prices({ to: bob, day }, { at: { on: "2026-03-03", time: "09:00" } }),
  );

  const one = Notify.use((notify) =>
    notify.chat.newMessage({ to: bob, message, room }),
  );

  const planned = Notify.use((notify) =>
    notify.chat.newMessage.plan({ to: bob, message, room }),
  );

  expectTypeOf(send).toEqualTypeOf<typeof later>();
  expectTypeOf(appointment).toEqualTypeOf<typeof morning>();
  expectTypeOf<Effect.Services<typeof send>>().toEqualTypeOf<Own>();
  expectTypeOf<Effect.Error<typeof send>>().toEqualTypeOf<PongFailure>();
  expectTypeOf<Effect.Services<typeof morning>>().toEqualTypeOf<
    Own | Directory | Tokens
  >();
  expectTypeOf<Effect.Services<typeof one>>().toEqualTypeOf<Notify>();
  expectTypeOf<Effect.Services<typeof planned>>().toEqualTypeOf<
    Notify | Messages | Rooms | Users | Access
  >();
};

/** What the audience fails with is a failure of the call. */
export const verifyAudience = () => {
  const sending = Own.use((own) =>
    own.a.prices.broadcast(
      { day },
      { audience: () => Effect.fail(new Weather({ day: "Monday" })), max: 10 },
    ),
  );

  expectTypeOf<Effect.Error<typeof sending>>().toEqualTypeOf<
    PongFailure | Weather
  >();
};

export const verifyOptions = () =>
  Own.use((own) =>
    // @ts-expect-error there is no such option
    own.a.prices({ to: bob, day }, { onyl: ["sms"] }),
  );

export const verifyChannel = () =>
  Own.use((own) =>
    // @ts-expect-error it does not go there
    own.a.alarm({ to: bob, code: "1" }, { only: ["inbox"] }),
  );

export const verifyTransaction = () =>
  Own.use((own) =>
    // @ts-expect-error nobody passes a transaction
    own.a.prices({ to: bob, day }, { tx: "none" }),
  );

/** Nobody switches off what is urgent. */
export const verifySwitches = () =>
  // @ts-expect-error there is nothing to prefer
  Own.use((own) => own.a.alarm.prefer({ to: bob, channels: { sms: false } }));

export const verifyDate = () =>
  pong.notification({
    ...base,
    kind: "activity",
    // @ts-expect-error its encoded form is a Date, and no database keeps one
    data: { day: Schema.Date },
    channels: { sms: "now" },
  });

export const verifyAnswer = () =>
  pong.notification({
    ...base,
    kind: "activity",
    data: { day: Schema.String },
    // @ts-expect-error yes or no, and not how many
    access: () => Effect.succeed(1),
    channels: { sms: "now" },
  });

export const verifyWords = () =>
  pong.notification({
    ...base,
    kind: "activity",
    data: { day: Schema.String },
    channels: {
      // @ts-expect-error a text message has a text
      sms: { content: () => Effect.succeed({ title: "" }) },
    },
  });

export const verifyLoad = () =>
  entity({
    id: Schema.String,
    // @ts-expect-error a list of them, and not one
    load: ([id = ""]) => Effect.succeed({ id }),
  });

declare const asking: Schema.Codec<string, string, Words>;

export const verifySchema = () =>
  pong.notification({
    ...base,
    kind: "activity",
    // @ts-expect-error a schema that asks a service cannot wait in a database
    data: { word: asking },
    channels: { sms: "now" },
  });

export const verifyRenamed = () =>
  pong.Service()(
    "Renamed",
    { a: { prices } },
    // @ts-expect-error there is no a.price
    { renamed: { "old.prices": "a.price" } },
  );

/** Layers can say it, too: what is missing is in the type. */
export const verifyLayers = () => {
  const worker = Layer.provide(
    Own.worker,
    Layer.succeed(Words, { short: Effect.succeed("") }),
  );

  expectTypeOf<Layer.Services<typeof worker>>().toEqualTypeOf<
    PongStore | Directory | Tokens | Prices
  >();
};

/** A Pong whose people ask nobody. */
const plain = new Pong({
  channels: { sms: channels.sms, inbox: channels.inbox },
  people: {
    user: (ids: UserId[]) =>
      Effect.succeed(
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { sms: null, inbox: id },
          gone: ({ channel }: { channel: string }) => {
            if (channel === "inbox") {
              return undefined;
            }

            return Tokens.use((tokens) => tokens.remove);
          },
        })),
      ),
  },
  plugins: [preferences()],
  mode: "live",
});

/** What asks somebody only now and then needs them too. */
export const verifySometimes = (isNew: boolean) => {
  const sometimes = plain.notification({
    ...base,
    kind: "activity",
    data: { day: Schema.DateFromString },
    channels: {
      sms: isNew
        ? {
            content: () =>
              Words.use((words) => words.short).pipe(
                Effect.map((text) => ({ text })),
              ),
          }
        : "now",
      inbox: {
        content: () => {
          if (isNew) {
            return { title: "", text: "", link: "" };
          }

          return Prices.use((prices) => prices.today).pipe(
            Effect.map((title) => ({ title, text: "", link: "" })),
          );
        },
      },
    },
  });

  expectTypeOf<NeedsOf<{ sometimes: typeof sometimes }>>().toEqualTypeOf<
    Tokens | Words | Prices
  >();
};

const rain = plain.notification({
  ...base,
  kind: "activity",
  data: { day: Schema.DateFromString },
  channels: { sms: "now" },
});

/** Whoever serves it reads the people, and not the Pong that it was described with. */
class Served extends pong.Service<Served>()("Served", { a: { rain } }) {}

export const verifyServer = () => {
  const plan = Served.use((served) => served.a.rain.plan({ to: bob, day }));

  expectTypeOf<Effect.Services<(typeof Served)["runWorker"]>>().toEqualTypeOf<
    PongStore | Tokens | Directory
  >();
  expectTypeOf<Layer.Services<(typeof Served)["worker"]>>().toEqualTypeOf<
    PongStore | Tokens | Directory
  >();
  expectTypeOf<Effect.Services<(typeof Served)["served"]>>().toEqualTypeOf<
    PongStore | Tokens | Directory
  >();
  expectTypeOf<Effect.Services<typeof plan>>().toEqualTypeOf<
    Served | Tokens | Directory
  >();
};

const isAllowed = plugin({
  name: "isAllowed",
  before: ({ to }: Moment<typeof watched.people>) => {
    expectTypeOf(to.id).toEqualTypeOf<UserId>();

    return Flags.use((flags) => flags.isOn).pipe(
      Effect.map((isOn) => {
        if (isOn) {
          return { status: "go" };
        }

        return { status: "drop" };
      }),
    );
  },
  after: ({ type }) => Metrics.use((metrics) => metrics.count(type)),
});

const watched = literal({
  channels: { sms: channels.sms },
  people: {
    user: (ids: UserId[]) =>
      Effect.succeed(
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { sms: null },
        })),
      ),
  },
  mode: "live",
});

const watching = new Pong({ ...watched, plugins: [isAllowed, preferences()] });

const hello = watching.notification({
  ...base,
  kind: "activity",
  data: { day: Schema.String },
  channels: { sms: "now" },
});

class Watched extends watching.Service<Watched>()("Watched", {
  a: { hello },
}) {}

declare const watchedNotify: typeof Watched.Service;

const office = entity({
  id: Schema.String,
  load: (ids) => Effect.succeed(ids.map((id) => ({ id }))),
});

const plainPeople = {
  user: async (ids: UserId[]) =>
    ids.map((id) => ({
      id,
      locale: "en",
      zone: "UTC",
      addresses: { sms: null },
    })),
};

const plainSetup = literal({
  store: memory(),
  channels: watched.channels,
  people: plainPeople,
  mode: "live",
});

/** The Pong of the core runs no Effect, so it would only find out later, or never. */
export const verifyPlainPong = () => {
  const plain = new PlainPong({ ...plainSetup, plugins: [preferences()] });

  plain.notification({
    ...base,
    kind: "activity",
    // @ts-expect-error it is loaded with an Effect
    data: { office },
    channels: { sms: "now" },
  });

  // @ts-expect-error it was described with the Pong of the Effect entry
  plain.serve({ a: { hello } });

  return new PlainPong({
    ...plainSetup,
    // @ts-expect-error it answers with an Effect
    plugins: [preferences(), isAllowed],
  });
};

/** Your own plugins hear about everything, so whoever can make something happen needs their services. */
export const verifyPlugins = () => {
  expectTypeOf<Layer.Services<(typeof Watched)["layer"]>>().toEqualTypeOf<
    PongStore | Metrics | Flags
  >();
  expectTypeOf<Layer.Services<(typeof Watched)["worker"]>>().toEqualTypeOf<
    PongStore | Metrics | Flags
  >();
  expectTypeOf<NeedsOfCall<(typeof Watched)["confirm"]["sms"]>>().toEqualTypeOf<
    PongStore | Metrics | Flags
  >();
  expectTypeOf<NeedsOfCall<(typeof Watched)["respond"]>>().toEqualTypeOf<
    PongStore | Metrics | Flags
  >();

  // The layer has them already.
  expectTypeOf<
    NeedsOfCall<typeof watchedNotify.a.hello.seen>
  >().toEqualTypeOf<never>();
  expectTypeOf<NeedsOfCall<typeof watchedNotify.a.hello.plan>>().toEqualTypeOf<
    Metrics | Flags
  >();

  plugin({
    name: "wrong",
    // @ts-expect-error it can go, wait or be dropped
    before: () => Effect.succeed({ status: "stop" }),
  });

  plugin({
    name: "plain",
    // @ts-expect-error for a plain answer there is `plugin` of the core
    before: () => ({ status: "go" }),
  });

  const teams = {
    team: (ids: string[]) =>
      Effect.succeed(
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { sms: null },
        })),
      ),
  };

  // @ts-expect-error made for users, and here only teams get messages
  return new Pong({ ...watched, people: teams, plugins: [isAllowed] });
};
