import { channel, link } from "@priemskiyyy/pong";
import { Pong, PongStore } from "@priemskiyyy/pong/effect";
import { PongSql } from "@priemskiyyy/pong-postgres/effect";
import { Context, Effect, Layer } from "effect";
import type { SqlClient } from "effect/sql";
import { z } from "zod";

class Users extends Context.Service<
  Users,
  { find: (ids: string[]) => Effect.Effect<{ id: string; email: string }[]> }
>()("Users") {}

const letters: string[] = [];

const pong = new Pong({
  channels: {
    email: channel({
      address: z.string(),
      content: ({ title }) => ({ subject: title }),
      send: async ({ address, content }) => {
        letters.push(`${address}: ${content.subject}`);

        return { status: "submitted" };
      },
    }),
  },
  people: {
    user: (ids: string[]) =>
      Effect.map(
        Users.use((users) => users.find(ids)),
        (users) =>
          users.map(({ id, email }) => ({
            id,
            locale: "en",
            zone: "UTC",
            addresses: { email },
          })),
      ),
  },
  plugins: [],
  mode: "live",
});

const greeted = pong.notification({
  kind: "activity",
  to: "user",
  access: "everyone",
  data: { name: z.string() },
  channels: { email: "now" },
  content: ({ name }) => ({
    title: `Hello from ${name}`,
    text: "",
    opens: link("https://acme.example"),
  }),
});

class Notify extends pong.Service<Notify>()("Notify", {
  hello: { greeted },
}) {}

const people = Layer.succeed(Users, {
  find: (ids) =>
    Effect.succeed(ids.map((id) => ({ id, email: `${id}@acme.example` }))),
});

// It only has to compile: here is no database.
export const store: Layer.Layer<
  PongStore,
  Layer.Error<ReturnType<typeof PongSql.layer>>,
  SqlClient.SqlClient
> = PongSql.layer();

const program = Effect.gen(function* () {
  const notify = yield* Notify;

  yield* notify.hello.greeted({ to: { id: "bob" }, name: "Ann" });
  yield* Notify.runWorker;
});

await Effect.runPromise(
  program.pipe(
    Effect.provide(
      Notify.layer.pipe(
        Layer.provideMerge(Layer.merge(PongStore.memory, people)),
      ),
    ),
  ),
);

console.log(JSON.stringify(letters));
