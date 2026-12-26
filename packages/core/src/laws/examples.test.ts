import { entity, secret } from "src/index";
import { people, room, startApp, toPerson } from "src/laws/examples.fixture";
import { hello } from "src/laws/hello.fixture";
import { ann, bob, guest, ops } from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { examples as sampled } from "src/sample/examples";
import { app, pong } from "src/sample/pong";
import { served as sample } from "src/sample/server";
import { testNotifications } from "src/testing";
import { expect, test } from "vitest";
import { z } from "zod";

const said = { data: { room, text: "Hi" }, loaded: { room } };
const code = { data: { code: "4711" } };
const news = { data: { issue: 12 } };

/** Collects the tests, and runs them like a test framework does. */
const collect = () => {
  const tests = new Map<string, () => Promise<void>>();

  return {
    tests,
    register: (name: string, run: () => Promise<void>) => {
      tests.set(name, run);
    },
    run: async () => {
      const failed = new Map<string, string>();

      for (const [name, start] of tests) {
        await start().catch((error: unknown) => failed.set(name, `${error}`));
      }

      return failed;
    },
  };
};

test("every notification gets a test for each channel and each person, and none of them touches the world outside", async () => {
  const { served, touched } = startApp();
  const { tests, register, run } = collect();

  testNotifications(served, {
    test: register,
    people,
    examples: { a: { said: [said], code: [code], news: [news] } },
  });

  expect([...tests.keys()]).toEqual([
    'a.said by push for user "bob" in en',
    'a.said by push for user "olena" in uk',
    'a.said by email for user "bob" in en',
    'a.said by email for user "olena" in uk',
    'a.code by email for user "bob" in en',
    'a.code by email for user "olena" in uk',
    'a.code by push for user "bob" in en',
    'a.code by push for user "olena" in uk',
    'a.news by email for user "bob" in en',
    'a.news by email for user "olena" in uk',
  ]);
  expect(await run()).toEqual(new Map());
  expect(touched).not.toHaveBeenCalled();
});

test("the words of one language are wrong: only the tests of that language fail, and they say which example it was", async () => {
  const { served } = startApp({
    write: (locale) => {
      if (locale === "uk") {
        throw new Error("There is no Ukrainian yet");
      }

      return "Hello";
    },
  });

  const { register, run } = collect();

  testNotifications(served, {
    test: register,
    people,
    examples: { a: { said: [said], code: [code], news: [news] } },
  });

  const wrong = "Error: example 1: There is no Ukrainian yet";

  expect(await run()).toEqual(
    new Map([
      ['a.said by push for user "olena" in uk', wrong],
      ['a.said by email for user "olena" in uk', wrong],
    ]),
  );
});

test("a value that is missing in the words is a mistake", async () => {
  const { served } = startApp({ write: () => `${undefined}` });
  const { register, run } = collect();

  testNotifications(served, {
    test: register,
    people: { user: [toPerson("bob", "en")] },
    examples: { a: { said: [said], code: [code], news: [news] } },
  });

  expect([...(await run()).values()]).toEqual([
    'Error: example 1: The words say "undefined": {"title":"undefined Design","body":"Hi"}',
    'Error: example 1: The words say "undefined": {"subject":"undefined Design","text":"Hi forever"}',
  ]);
});

test("a value that may be missing, and every example has it: words that do not expect that are wrong", async () => {
  const rooms = entity({
    id: z.string(),
    load: async (ids) => ids.map((id) => ({ id })),
  });

  const { register, run } = collect();

  testNotifications(
    pong.serve({
      a: {
        one: pong.notification({
          ...hello,
          data: {
            room: rooms,
            who: z.object({ note: z.string().optional() }),
            left: z.number().nullable(),
            role: z.string().default("guest"),
            code: secret(z.string().optional()),
          },
          channels: {
            sms: { content: ({ code }) => ({ text: `${code}` }) },
            push: {
              content: ({ room, who, role }) => ({
                title: `${role} in ${room.id}`,
                body: `${who.note}`,
                url: "https://example.com",
              }),
            },
            inbox: "now",
          },
          content: ({ left }) => ({
            title: "Hello",
            text: `${left?.toFixed()}`,
            opens: app.signIn({}),
          }),
        }),
      },
    }),
    {
      test: register,
      people: { user: [bob], guest: [guest], team: [ops] },
      examples: {
        a: {
          one: [
            {
              data: {
                room: { id: "r1" },
                who: { note: "Hi" },
                left: 4,
                role: "owner",
                code: "4711",
              },
              loaded: { room: { id: "r1" } },
            },
          ],
        },
      },
    },
  );

  expect([...(await run()).values()]).toEqual([
    'Error: example 1 without code: The words say "undefined": {"text":"undefined"}',
    'Error: example 1 without who.note: The words say "undefined": {"title":"owner in r1","body":"undefined","url":"https://example.com"}',
    'Error: example 1 with null in left: The words say "undefined": {"title":"Hello","text":"undefined","link":"/sign-in"}',
  ]);
});

test("words that are only wrong for several together are wrong", async () => {
  const { served } = startApp({
    write: (_locale, count) => `${["nobody", "Hello"][count]}`,
  });

  const { register, run } = collect();

  const other = { data: { room, text: "You" }, loaded: { room } };

  testNotifications(served, {
    test: register,
    people: { user: [toPerson("bob", "en")] },
    examples: { a: { said: [said, other], code: [code], news: [news] } },
  });

  expect([...(await run()).values()]).toEqual([
    'Error: 2 together: The words say "undefined": {"title":"undefined Design","body":"2 messages"}',
    'Error: 2 together: The words say "undefined": {"subject":"undefined Design","text":"2 messages forever"}',
  ]);
});

test("what was loaded has to be what the data names", async () => {
  const { served } = startApp();
  const { register, run } = collect();

  testNotifications(served, {
    test: register,
    people: { user: [toPerson("bob", "en")] },
    examples: {
      a: {
        said: [{ ...said, loaded: { room: { id: "r2", name: "Sales" } } }],
        code: [code],
        news: [news],
      },
    },
  });

  expect([...(await run()).values()]).toEqual([
    'Error: example 1: loaded.room has the id "r2", but data.room has "r1"',
    'Error: example 1: loaded.room has the id "r2", but data.room has "r1"',
  ]);
});

test("nobody to show it to, or nothing to show: that is said before any test runs", () => {
  const { served } = startApp();
  const { register } = collect();
  const all = { said: [said], code: [code], news: [news] };

  expect(() =>
    testNotifications(served, {
      test: register,
      people: { user: [] },
      examples: pretend({ a: all }),
    }),
  ).toThrow("add one person to people.user");
  expect(() =>
    testNotifications(served, {
      test: register,
      people,
      examples: pretend({ a: { ...all, code: [] } }),
    }),
  ).toThrow("a.code needs at least one example");
  expect(() =>
    testNotifications(served, {
      test: register,
      people,
      examples: pretend({ a: { ...all, old: [code] } }),
    }),
  ).toThrow("There is an example for a.old, but nobody serves it");
});

testNotifications(sample, {
  test,
  examples: sampled,
  people: {
    user: [bob, { ...ann, locale: "uk" }],
    guest: [guest],
    team: [ops],
  },
});
