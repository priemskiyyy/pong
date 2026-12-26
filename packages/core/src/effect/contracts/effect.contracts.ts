import { Context, Effect, Layer, Schema } from "effect";
import type { SqlClient } from "effect/sql/SqlClient";
import { given } from "src/contracts/given.fixture";
import { Notify } from "src/effect/sample/Notify";
import { Access } from "src/effect/sample/Services";
import type { Messages, Rooms, Users } from "src/effect/sample/Services";
import { post } from "src/effect/sample/post";
import type { NeedsOf } from "src/effect/types/internal/NeedsOf";
import type { PongStore } from "src/effect/utils/PongStore";
import { channels } from "src/sample/channels";
import { app } from "src/sample/pong";
import { Pong } from "src/effect/utils/Pong";
import type { UserId } from "src/sample/ids/UserId";
import { literal } from "src/contracts/literal.fixture";
import type { Recipient } from "src/types/Recipient";
import { quietHours } from "src/index";
import { expectTypeOf } from "vitest";

declare const live: {
  sql: Layer.Layer<SqlClient>;
  store: Layer.Layer<PongStore>;
  messages: Layer.Layer<Messages>;
  rooms: Layer.Layer<Rooms>;
  users: Layer.Layer<Users>;
  access: Layer.Layer<Access>;
};

const { sql, store, messages, rooms, users: people, access } = live;
const { bob, room, message, attempt } = given;
const services = Layer.mergeAll(sql, store, messages);

class Flags extends Context.Service<Flags, { isOn: Effect.Effect<boolean> }>()(
  "Flags",
) {}

const users = literal({ locale: "en", zone: "UTC" });

const base = literal({
  channels,
  people: {
    user: (ids: UserId[]) =>
      Effect.succeed(
        ids.map((id) => ({ ...users, id, addresses: { sms: null } })),
      ),
  },
  mode: "live",
});

const note = literal({
  kind: "activity",
  to: "user",
  data: { id: Schema.String },
  content: () => ({ title: "", text: "", opens: app.signIn({}) }),
});

const pong = new Pong({ ...base, plugins: [] });

const ownHours = quietHours(({ id }: Recipient<typeof base.people>) => {
  expectTypeOf(id).toEqualTypeOf<UserId>();

  return "never";
});

export const quiet = new Pong({ ...base, plugins: [ownHours] });

export const loud = new Pong({
  ...base,
  people: {
    team: (ids: string[]) =>
      Effect.succeed(
        ids.map((id) => ({ ...users, id, addresses: { sms: null } })),
      ),
  },
  // @ts-expect-error made for users, and here only teams get messages
  plugins: [ownHours],
});

const checked = pong.notification({
  ...note,
  access: ({ to }) => Access.use((access) => access.canRead(to, message)),
  relevant: ({ now }) => {
    expectTypeOf(now).toEqualTypeOf<Date>();

    return Flags.use((flags) => flags.isOn);
  },
  channels: { sms: "now" },
});

// Everything is provided, so it can run.
export const runWorker = () =>
  Effect.runPromise(
    Layer.launch(
      Layer.provide(Layer.mergeAll(store, messages, rooms, people, access))(
        Notify.worker,
      ),
    ),
  );

export const runPost = () =>
  Effect.runPromise(
    post("Hi", bob, room).pipe(
      Effect.provide(Notify.layer.pipe(Layer.provideMerge(services))),
    ),
  );

// Something is missing, and the type names it. Effect runs nothing that still needs something.
export const verifyServices = () => {
  expectTypeOf<Layer.Services<(typeof Notify)["worker"]>>().toEqualTypeOf<
    PongStore | Messages | Rooms | Users | Access
  >();

  expectTypeOf<NeedsOf<{ checked: typeof checked }>>().toEqualTypeOf<
    Access | Flags
  >();

  const withoutAccess = Layer.mergeAll(store, messages, rooms, people);

  const worker = Layer.provide(withoutAccess)(Notify.worker);

  expectTypeOf<Layer.Services<typeof worker>>().toEqualTypeOf<Access>();
  expectTypeOf<Effect.Services<ReturnType<typeof post>>>().toEqualTypeOf<
    Notify | SqlClient | Messages
  >();
};

export const verifyPeople = () =>
  new Pong({
    ...base,
    plugins: [],
    people: {
      // @ts-expect-error a number is no address for sms
      user: (ids: UserId[]) =>
        Effect.succeed(
          ids.map((id) => ({ ...users, id, addresses: { sms: 5 } })),
        ),
    },
  });

export const verifyFeature = () =>
  // @ts-expect-error a notification needs a feature
  pong.Service()("Flat", { checked });

export const verifyForeign = () => {
  const other = new Pong({
    ...base,
    plugins: [],
    channels: { email: channels.email },
    people: {
      user: (ids: UserId[]) =>
        Effect.succeed(
          ids.map((id) => ({ ...users, id, addresses: { email: null } })),
        ),
    },
  });

  // @ts-expect-error made for an app with sms, and this one has only email
  return other.Service()("Other", { chat: { checked } });
};

export const verifyRoom = () =>
  Notify.use((notify) =>
    // @ts-expect-error a message is not a room
    notify.chat.newMessage({ to: bob, message, room: message }),
  );

export const verifyCode = () =>
  Notify.use((notify) =>
    // @ts-expect-error the code is missing
    notify.account.signInCode({ to: bob, attempt }),
  );

export const verifySeen = () =>
  Notify.use((notify) => notify.chat.newMessage.seen({ to: bob, room }));
