// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { listSettings } from "src/listSettings";
import type { served } from "src/laws/desk.fixture";
import { hold } from "src/laws/hold.fixture";
import { openPhone } from "src/laws/phone.fixture";
import type { SettingsWords } from "src/types/SettingsWords";
import { afterEach, expect, test } from "vitest";

afterEach(cleanup);

const WORDS = {
  all: { push: "Push", email: "Email", inbox: "In the app" },
  each: { chat: { newMessage: "New messages", mention: "Mentions" } },
} satisfies SettingsWords<typeof served, "user">;

const start = async () => {
  const phone = openPhone();
  const { result, unmount } = renderHook(() => phone.useSettings());

  await waitFor(() => expect(result.current.status).toBe("ready"));

  return {
    ...phone,
    unmount,
    read: () => {
      if (result.current.status !== "ready") {
        throw new Error(`The settings are ${result.current.status}`);
      }

      return result.current;
    },
    readOnServer: () => phone.person({ user: { id: "bob" } }).settings(),
  };
};

test("only what this kind of person can switch off", async () => {
  const { read } = await start();

  expect(read().settings).toEqual({
    all: { push: true, email: true, inbox: true },
    each: {
      chat: {
        newMessage: { push: true, inbox: true, email: true },
        mention: { push: true, email: false },
      },
    },
  });
});

test("a switch moves at once, and the server knows it", async () => {
  const { read, readOnServer } = await start();
  const saving: Promise<unknown>[] = [];

  act(() => {
    saving.push(
      read().change({
        all: { email: false },
        each: { chat: { newMessage: { push: false } } },
      }),
    );
  });

  expect(read().settings.all.email).toBe(false);
  expect(read().settings.each.chat.newMessage).toEqual({
    push: false,
    inbox: true,
    email: true,
  });
  await act(async () =>
    expect(await Promise.all(saving)).toEqual([{ status: "saved" }]),
  );

  expect(read().settings.all.email).toBe(false);
  expect(await readOnServer()).toMatchObject({
    all: { email: false, push: true },
    each: { chat: { newMessage: { push: false, email: true } } },
  });
});

test("the server does not take it: the switch goes back, and the screen hears of it", async () => {
  const { read, readOnServer, line } = await start();

  line.carry = async () => new Response("", { status: 500 });

  const saving = act(() => read().change({ all: { push: false } }));

  expect(await saving).toMatchObject({
    status: "failed",
    error: new Error("https://acme.example/pong answered with 500"),
  });
  expect(read().settings.all.push).toBe(true);
  expect((await readOnServer()).all.push).toBe(true);
});

test("the login page of a hotel answers with 200, and that is not saved", async () => {
  const { read, line } = await start();

  line.carry = async () => new Response("<html>Welcome</html>");

  const saving = act(() => read().change({ all: { push: false } }));

  expect(await saving).toMatchObject({ status: "failed" });
  expect(read().settings.all.push).toBe(true);
});

test("an answer from before the tap does not move the switch back", async () => {
  const { read, line, refresh, asked } = await start();
  const slow = hold<Awaited<ReturnType<typeof line.carry>>>();
  const later = hold<Awaited<ReturnType<typeof line.carry>>>();
  const { carry } = line;

  line.carry = slow.delay;
  act(refresh);
  await waitFor(() => expect(slow.count()).toBe(1));

  line.carry = async (answer) => {
    // The server takes it, and what it says afterwards is slow as well.
    if (asked.at(-1)?.method === "POST") {
      return carry(answer);
    }

    return later.delay(answer);
  };

  await act(() => read().change({ all: { push: false } }));
  await act(async () => {
    slow.release();
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  });

  expect(read().settings.all.push).toBe(false);
});

test("somebody taps quickly: the last word counts, however slow the way is", async () => {
  const { read, readOnServer, line, asked } = await start();
  const slow = hold<Awaited<ReturnType<typeof line.carry>>>();

  line.carry = slow.carry;

  const saving: Promise<unknown>[] = [];

  for (const push of [false, true, false]) {
    act(() => {
      saving.push(read().change({ all: { push } }));
    });
    expect(read().settings.all.push).toBe(push);
  }

  // One after the other, or the second could arrive first.
  expect(asked.filter(({ method }) => method === "POST")).toHaveLength(1);

  for (let turn = 0; turn < 4; turn += 1) {
    await waitFor(() => expect(slow.count()).toBe(1));
    await act(async () => {
      slow.release();
      await Promise.resolve();
    });
    expect(read().settings.all.push).toBe(false);
  }

  expect(await Promise.all(saving)).toEqual(
    Array.from({ length: 3 }, () => ({ status: "saved" })),
  );
  expect((await readOnServer()).all.push).toBe(false);
});

test("somebody taps and leaves the screen: it is saved all the same", async () => {
  const { read, readOnServer, line, unmount } = await start();
  const slow = hold<Awaited<ReturnType<typeof line.carry>>>();

  line.carry = slow.carry;

  const { change } = read();

  const saving = [
    change({ all: { push: false } }),
    change({ all: { email: false } }),
  ];

  unmount();

  for (const one of saving) {
    await waitFor(() => expect(slow.count()).toBe(1));
    slow.release();
    expect(await one).toEqual({ status: "saved" });
  }

  expect((await readOnServer()).all).toMatchObject({
    push: false,
    email: false,
  });
});

test("the whole screen as a list, with a title for every switch", async () => {
  const { read, readOnServer } = await start();
  const { all, each } = listSettings(read(), WORDS);

  expect(all).toMatchObject([
    { channel: "push", title: "Push", isOn: true },
    { channel: "email", title: "Email", isOn: true },
    { channel: "inbox", title: "In the app", isOn: true },
  ]);
  expect(each).toMatchObject([
    {
      name: "chat.newMessage",
      title: "New messages",
      switches: [
        { channel: "push", title: "Push", isOn: true },
        { channel: "email", title: "Email", isOn: true },
        { channel: "inbox", title: "In the app", isOn: true },
      ],
    },
    {
      name: "chat.mention",
      title: "Mentions",
      switches: [
        { channel: "push", isOn: true },
        { channel: "email", isOn: false },
      ],
    },
  ]);

  await act(async () => {
    await all[0]?.change(false);
    await each[1]?.switches[1]?.change(true);
  });

  expect(await readOnServer()).toMatchObject({
    all: { push: false },
    each: { chat: { mention: { push: true, email: true } } },
  });
});

test("the server is newer or older than the app on the phone: the list shows what both know", async () => {
  const phone = openPhone();

  phone.line.carry = async () =>
    Response.json({
      person: "x",
      all: { push: true, fax: true },
      each: {
        chat: { newMessage: { push: true, fax: true } },
        letters: { weekly: { email: true } },
      },
    });

  const { result } = renderHook(() => phone.useSettings());

  await waitFor(() => expect(result.current.status).toBe("ready"));

  if (result.current.status !== "ready") {
    throw new Error("It failed");
  }

  expect(listSettings(result.current, WORDS)).toMatchObject({
    all: [{ channel: "push" }],
    each: [{ name: "chat.newMessage", switches: [{ channel: "push" }] }],
  });
});

test.each([
  [{ person: "x", all: { push: "yes" }, each: {} }],
  [{ person: "x", all: {}, each: { chat: true } }],
  [{ person: "x", all: {}, each: { chat: { newMessage: [true] } } }],
  [{ all: {}, each: {} }],
])("switches that make no sense break no screen: %j", async (answer) => {
  const phone = openPhone();

  phone.line.carry = async () => Response.json(answer);

  const { result } = renderHook(() => phone.useSettings());

  await waitFor(() =>
    expect(result.current).toMatchObject({
      status: "failed",
      error: new Error(
        "What answers at https://acme.example/pong is not served.respond()",
      ),
    }),
  );
});
