import { HeldClock } from "src/engine/time/HeldClock";
import { channel, entity, memory, plugin, Pong } from "src/index";
import { hello } from "src/laws/hello.fixture";
import { bob, none, noon } from "src/laws/people.fixture";
import { postPeople, toPostUser } from "src/laws/small.fixture";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { startWorld } from "src/testing/startWorld";
import * as v from "valibot";
import { expect, test } from "vitest";
import { z } from "zod";

/** An app that writes down every error that it hears about. */
const createLoud = (render: (content: { title: string }) => unknown) => {
  const heard: string[] = [];

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    render: async (content) => {
      await render(content);

      return content;
    },
    send: async () => ({ status: "submitted" }),
  });

  const loud = new Pong({
    store: memory(),
    channels: { post },
    people: postPeople,
    plugins: [
      plugin({
        name: "tell",
        after: (event) => {
          if (event.type === "threw") {
            heard.push(`${event.error}`);
          }
        },
      }),
    ],
    mode: "live",
  });

  return { loud, heard };
};

const createOptions = () => ({
  clock: new HeldClock(noon),
  database: new MemoryDatabase(),
  people: { user: [toPostUser(bob.id)] },
  patience: 20,
});

test("a whole group cannot be loaded together, and each alone can: it goes, and you hear why it was slow", async () => {
  const { loud, heard } = createLoud(() => {});

  const photo = entity({
    id: z.string(),
    load: async (ids) => {
      if (ids.length > 1) {
        throw new Error("Too many at once");
      }

      return ids.map((id) => ({ id }));
    },
  });

  const liked = loud.notification({
    ...hello,
    group: { by: () => "all", within: "5m" },
    channels: { post: "now" },
    data: { photo },
  });

  const { notify, advance, outbox } = startWorld(
    loud.serve({ a: { liked } }),
    createOptions(),
  );

  await notify.a.liked({ to: bob, photo: { id: "1" } }, none);
  await notify.a.liked({ to: bob, photo: { id: "2" } }, none);
  await advance("0m");

  expect(outbox.post).toHaveLength(1);
  expect(heard).toEqual(["Error: Too many at once"]);
});

test("what waits does not fit the new version: you hear which one and which field", async () => {
  const { loud, heard } = createLoud(() => {});

  const channels = { post: { after: "1h", unless: "seen" } } satisfies {
    post: { after: "1h"; unless: "seen" };
  };

  const old = loud.notification({
    ...hello,
    data: { diagnosis: v.string() },
    channels,
  });

  const changed = loud.notification({
    ...hello,
    data: { diagnosis: v.number() },
    channels,
  });

  const options = createOptions();
  const before = startWorld(loud.serve({ a: { note: old } }), options);
  const after = startWorld(loud.serve({ a: { note: changed } }), options);

  await before.notify.a.note({ to: bob, diagnosis: "hunter2" }, none);
  await after.advance("2h");

  expect(after.outbox.post).toEqual([]);
  // Valibot would repeat the value, and a plugin like analytics() gets this error.
  expect(heard).toEqual(
    Array.from(
      { length: 4 },
      () =>
        "PongError: A stored a.note does not fit any more: look at diagnosis",
    ),
  );
});

test("a template takes forever once: tried again a minute later, and you hear about it", async () => {
  let rendered = 0;

  const { loud, heard } = createLoud(async () => {
    rendered += 1;

    if (rendered === 1) {
      await new Promise(() => {});
    }
  });

  const note = loud.notification({ ...hello, channels: { post: "now" } });

  const { notify, advance, outbox } = startWorld(
    loud.serve({ a: { note } }),
    createOptions(),
  );

  await notify.a.note({ to: bob, n: 1 }, none);
  await advance("1m");

  expect(outbox.post).toHaveLength(1);
  expect(heard).toEqual(["TimeoutError: No answer after 20 ms"]);
});
