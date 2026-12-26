import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { createHouse } from "src/effect/laws/house.fixture";

const bob = { id: "bob" };

/** The link at the end of a news message. */
const readToken = (message: { unsubscribe: string | null } | undefined) =>
  `${new URL(`${message?.unsubscribe}`).searchParams.get("token")}`;

describe("everything about one person", () => {
  it.effect("a dead address is taken away by an Effect", () => {
    const { Notify, layer, answers, removed } = createHouse();

    answers.post = { status: "rejected", reason: "address-gone" };

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.days.reminder({ to: bob, day: "Monday" });
      yield* Notify.runWorker;

      expect(removed).toEqual(["bob"]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("a provider that calls later can say so, too", () => {
    const { Notify, layer, removed } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.days.reminder({ to: bob, day: "Monday" });
      yield* Notify.runWorker;
      yield* Notify.confirm.post({ id: "post-1" }, { status: "address-gone" });

      expect(removed).toEqual(["bob"]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("their inbox and their switches", () => {
    const { Notify, layer, received } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;
      const person = Notify.person({ user: bob });

      yield* notify.news.offer.prefer({ to: bob, channels: { inbox: true } });
      yield* notify.news.offer({ to: bob, month: "May" });
      yield* Notify.runWorker;

      const { each } = yield* person.settings();
      const { items, unseen } = yield* person.inbox();

      expect(each.news.offer).toEqual({ post: false, inbox: true });
      expect(received).toEqual([]);
      expect(items).toMatchObject([{ title: "New in May", seen: null }]);
      expect(unseen).toEqual({ count: 1 });

      yield* person.seen("all");

      expect((yield* person.inbox()).unseen).toEqual({ count: 0 });

      yield* person.prefer({ inbox: false });

      expect((yield* person.settings()).all).toMatchObject({ inbox: false });

      yield* person.forget();

      expect((yield* person.inbox()).items).toEqual([]);
    }).pipe(Effect.provide(layer));
  });

  it.effect("the link at the end of a news message", () => {
    const { Notify, layer, received } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.news.offer.prefer({ to: bob, channels: { post: true } });
      yield* notify.news.offer({ to: bob, month: "May" });
      yield* Notify.runWorker;

      expect(yield* Notify.unsubscribe("nobody's")).toEqual({
        status: "unknown-token",
      });
      expect(yield* Notify.unsubscribe(readToken(received[0]))).toEqual({
        status: "done",
      });

      yield* notify.news.offer({ to: bob, month: "June" });
      yield* Notify.runWorker;

      expect(received).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });

  it.effect("the hooks of the app get an answer", () => {
    const { Notify, layer } = createHouse();

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.news.offer.prefer({ to: bob, channels: { inbox: true } });
      yield* notify.news.offer({ to: bob, month: "May" });
      yield* Notify.runWorker;

      const response = yield* Notify.respond(
        new Request("https://acme.example/pong?show=inbox"),
        { as: { user: bob } },
      );

      expect(
        yield* Effect.promise(async (): Promise<unknown> => response.json()),
      ).toMatchObject({
        items: [{ title: "New in May" }],
        unseen: { count: 1 },
      });
    }).pipe(Effect.provide(layer));
  });
});
