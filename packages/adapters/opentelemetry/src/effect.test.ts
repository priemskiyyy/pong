import * as OtelTracer from "@effect/opentelemetry/OtelTracer";
import { expect, it } from "@effect/vitest";
import * as api from "@opentelemetry/api";
import { channel, link } from "@priemskiyyy/pong";
import { Pong, PongStore } from "@priemskiyyy/pong/effect";
import { Effect, Layer } from "effect";
import { opentelemetry } from "src/opentelemetry";
import { isInside } from "src/testing/isInside.fixture";
import { startTracing } from "src/testing/startTracing.fixture";
import { afterEach } from "vitest";
import { z } from "zod";

const post = channel({
  address: z.string(),
  content: ({ title }) => ({ title }),
  send: async () => ({ status: "submitted" }),
});

const pong = new Pong({
  channels: { post },
  people: {
    user: Effect.fn("people.user")((ids: string[]) =>
      Effect.succeed(
        ids.map((id) => ({
          id,
          locale: "en",
          zone: "UTC",
          addresses: { post: id },
        })),
      ),
    ),
  },
  plugins: [opentelemetry({ api })],
  mode: "live",
});

const paid = pong.notification({
  kind: "activity",
  to: "user",
  data: { order: z.string() },
  access: "everyone",
  channels: { post: "now" },
  content: ({ order }) => ({
    title: `Order ${order}`,
    text: "",
    opens: link("https://acme.example"),
  }),
});

class Notify extends pong.Service<Notify>()("Notify", { shop: { paid } }) {}

const stops: (() => Promise<void>)[] = [];

afterEach(async () => {
  for (const stop of stops.splice(0)) {
    await stop();
  }
});

it.live(
  "an app with Effect has spans of its own: a delivery belongs to the one that sent it",
  () => {
    const { find, stop } = startTracing();

    stops.push(stop);

    return Effect.gen(function* () {
      const notify = yield* Notify;

      yield* notify.shop
        .paid({ to: { id: "bob" }, order: "o1" })
        .pipe(Effect.withSpan("POST /pay"));

      yield* Notify.runWorker.pipe(Effect.withSpan("GET /cron"));

      const request = find("POST /pay");
      const send = find("notify.shop.paid");
      const delivery = find("pong post shop.paid");

      expect(isInside(send, request)).toBe(true);
      expect(isInside(delivery, send)).toBe(true);
    }).pipe(
      Effect.provide(
        Notify.layer.pipe(
          Layer.provideMerge(PongStore.memory),
          Layer.provideMerge(OtelTracer.layerGlobal),
        ),
      ),
    );
  },
);
