import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer, Schema } from "effect";
import { literal } from "src/contracts/literal.fixture";
import { entity, Pong, PongStore, secret } from "src/effect";
import { channel, link, secrets } from "src/index";
import { vault } from "src/sample/vault";
import type { Outgoing } from "src/types/Outgoing";
import { z } from "zod";

const bob = { id: "bob" };
const first = new Date("2026-05-01T00:00:00.000Z");

const RoomId = Schema.NumberFromString.pipe(Schema.brand("RoomId"));

const toRoomId = Schema.decodeUnknownSync(RoomId);

/** An app whose schemas say something else than what the database keeps. */
const createDiary = () => {
  const received: Outgoing<string, { title: string }>[] = [];

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async (message) => {
      received.push(message);

      return { status: "submitted" };
    },
    secrets: "allowed",
  });

  const loaded: unknown[] = [];

  const pong = new Pong({
    channels: { post },
    people: {
      user: (ids: string[]) =>
        Effect.succeed(
          ids.map((id) => ({
            id,
            locale: "en",
            zone: "UTC",
            addresses: { post: id },
          })),
        ),
    },
    plugins: [secrets(vault)],
    mode: "live",
  });

  const base = literal({
    kind: "activity",
    to: "user",
    access: "everyone",
    channels: { post: "now" },
  });

  const day = pong.notification({
    ...base,
    data: { day: Schema.DateFromString },
    content: ({ day }) => ({
      title: `${day.getUTCFullYear()}`,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  const room = pong.notification({
    ...base,
    data: {
      room: entity({
        id: RoomId,
        load: (ids) =>
          Effect.sync(() => {
            loaded.push(...ids);

            return ids.map((id) => ({ id, name: `Room ${id + 1}` }));
          }),
      }),
    },
    content: ({ room }) => ({
      title: room.name,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  const invoice = pong.notification({
    ...base,
    data: {
      invoice: entity({
        id: Schema.BigIntFromString,
        load: (ids) => Effect.succeed(ids.map((id) => ({ id, total: 5 }))),
      }),
    },
    content: ({ invoice }) => ({
      title: `${invoice.id} costs ${invoice.total}`,
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  const code = pong.notification({
    ...base,
    data: {
      id: z.string(),
      code: secret(Schema.String.check(Schema.isMinLength(4))),
      until: secret(Schema.DateFromString),
    },
    content: () => ({
      title: "Your code",
      text: "",
      opens: link("https://acme.example"),
    }),
    channels: {
      post: {
        content: ({ code, until }) => ({
          title: `${code} until ${until.getUTCFullYear()}`,
        }),
      },
    },
  });

  class Notify extends pong.Service<Notify>()("Notify", {
    diary: { day, room, invoice, code },
  }) {}

  return {
    Notify,
    loaded,
    received,
    layer: Notify.layer.pipe(Layer.provideMerge(PongStore.memory)),
  };
};

describe("an Effect Schema, as it is", () => {
  it.effect("a date goes in and a date comes out", () => {
    const { Notify, layer, received } = createDiary();

    return Effect.gen(function* () {
      const { diary } = yield* Notify;

      yield* diary.day({ to: bob, day: first });
      yield* Notify.runWorker;

      const [found] = yield* diary.day.explain({ to: bob, day: first });

      expect(received).toMatchObject([{ content: { title: "2026" } }]);
      expect(found?.channels.post.at(-1)?.outcome.status).toBe("submitted");
    }).pipe(Effect.provide(layer));
  });

  it.effect("explain and cancel find it by what it is in the code", () => {
    const { Notify, layer, received } = createDiary();

    return Effect.gen(function* () {
      const { diary } = yield* Notify;
      const which = { to: bob, room: { id: toRoomId("7") } };

      yield* diary.room(which);

      expect(yield* diary.room.explain(which)).toHaveLength(1);

      yield* diary.room.cancel(which);
      yield* Notify.runWorker;

      expect(received).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("an id is loaded as what it is in the code", () => {
    const { Notify, layer, received, loaded } = createDiary();

    return Effect.gen(function* () {
      const { diary } = yield* Notify;

      yield* diary.room({ to: bob, room: { id: toRoomId("7") } });
      yield* Notify.runWorker;

      expect(loaded).toEqual([7]);
      expect(received).toMatchObject([{ content: { title: "Room 8" } }]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("an id that JSON does not know is found again", () => {
    const { Notify, layer, received } = createDiary();

    return Effect.gen(function* () {
      const { diary } = yield* Notify;

      yield* diary.invoice({ to: bob, invoice: { id: 7n } });
      yield* Notify.runWorker;

      expect(received).toMatchObject([{ content: { title: "7 costs 5" } }]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("a secret is sealed, and next to a schema of somebody else", () => {
    const { Notify, layer, received } = createDiary();

    return Effect.gen(function* () {
      const { diary } = yield* Notify;

      yield* diary.code({ to: bob, id: "1", code: "4711", until: first });
      yield* Notify.runWorker;

      expect(received).toMatchObject([
        { content: { title: "4711 until 2026" } },
      ]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("what does not fit is a failure, and says which field", () => {
    const { Notify, layer } = createDiary();

    return Effect.gen(function* () {
      const { diary } = yield* Notify;

      const failure = yield* diary
        .day({ to: bob, day: new Date(NaN) })
        .pipe(Effect.flip);

      expect(failure).toMatchObject({
        _tag: "PongError",
        code: "INVALID_DATA",
      });
      expect(failure.message).toMatch(/^day/u);
    }).pipe(Effect.provide(layer));
  });

  it.effect("a secret that does not fit is not repeated anywhere", () => {
    const { Notify, layer } = createDiary();

    return Effect.gen(function* () {
      const { diary } = yield* Notify;

      const failure = yield* diary
        .code({ to: bob, id: "1", code: "abc", until: first })
        .pipe(Effect.flip);

      expect(failure.message).toBe("code does not fit its schema");
      expect(failure.cause).toBeUndefined();
    }).pipe(Effect.provide(layer));
  });
});
