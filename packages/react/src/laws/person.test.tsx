// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { hold } from "src/laws/hold.fixture";
import { openPhone } from "src/laws/phone.fixture";
import { afterEach, expect, test } from "vitest";

afterEach(cleanup);

const UNKNOWN =
  "The session is another one now, and nobody knows if this was saved";

const UNSAVED = "The session is another one now, and this was not saved";

const start = async () => {
  const phone = openPhone();

  await phone.write(2, "bob");
  await phone.write(1, "ann");

  const inbox = renderHook(() => phone.useInbox());
  const settings = renderHook(() => phone.useSettings());

  await waitFor(() => {
    expect(inbox.result.current.status).toBe("ready");
    expect(settings.result.current.status).toBe("ready");
  });

  return {
    ...phone,
    readInbox: () => inbox.result.current,
    readSettings: () => settings.result.current,
    listTitles: () => {
      if (inbox.result.current.status !== "ready") {
        return inbox.result.current.status;
      }

      return inbox.result.current.items.map(({ title }) => title);
    },
    change: (push: boolean) => {
      if (settings.result.current.status !== "ready") {
        throw new Error("There are no switches");
      }

      return settings.result.current.change({ all: { push } });
    },
    readOnServer: async (id: string) =>
      (await phone.person({ user: { id } }).settings()).all.push,
  };
};

test("somebody else signs in: what belonged to the last person is gone at once", async () => {
  const { session, reset, listTitles, readSettings } = await start();

  expect(listTitles()).toEqual(["Message 2", "Message 1"]);

  session.user = { id: "ann" };
  act(reset);

  expect(listTitles()).toBe("loading");
  expect(readSettings()).toEqual({ status: "loading" });
  await waitFor(() => expect(listTitles()).toEqual(["Message 3"]));
});

test("an answer for the last person that is still on its way is never shown", async () => {
  const { session, reset, refresh, line, listTitles } = await start();
  const slow = hold<Awaited<ReturnType<typeof line.carry>>>();
  const { carry } = line;

  line.carry = slow.delay;
  act(refresh);
  await waitFor(() => expect(slow.count()).toBe(2));
  line.carry = carry;
  session.user = { id: "ann" };
  act(reset);
  await waitFor(() => expect(listTitles()).toEqual(["Message 3"]));
  await act(async () => {
    slow.release();
    slow.release();
    await Promise.resolve();
  });

  expect(listTitles()).toEqual(["Message 3"]);
});

test("the same, if it arrives before the first answer for the next person", async () => {
  const { session, reset, refresh, line, listTitles } = await start();
  const old = hold<Awaited<ReturnType<typeof line.carry>>>();
  const next = hold<Awaited<ReturnType<typeof line.carry>>>();

  line.carry = old.delay;
  act(refresh);
  await waitFor(() => expect(old.count()).toBe(2));
  line.carry = next.delay;
  session.user = { id: "ann" };
  act(reset);
  await waitFor(() => expect(next.count()).toBe(2));
  await act(async () => {
    old.release();
    old.release();
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  });

  expect(listTitles()).toBe("loading");
  await act(async () => {
    next.release();
    next.release();
    await Promise.resolve();
  });
  await waitFor(() => expect(listTitles()).toEqual(["Message 3"]));
});

test("what the last person has tapped is never sent for the next one", async () => {
  const phone = await start();
  const { session, reset, line, change, readOnServer, asked } = phone;
  const slow = hold<Awaited<ReturnType<typeof line.carry>>>();
  const { carry } = line;

  const sent: Promise<unknown>[] = [];

  line.carry = (answer) => {
    const request = slow.carry(answer);

    sent.push(request);

    return request;
  };

  const saving: Promise<unknown>[] = [];

  act(() => {
    saving.push(change(false), change(true), change(false));
  });

  const before = asked.length;

  line.carry = carry;
  session.user = { id: "ann" };
  act(reset);

  expect(await Promise.all(saving)).toMatchObject([
    { status: "failed", error: { message: UNKNOWN } },
    { status: "failed", error: { message: UNSAVED } },
    { status: "failed", error: { message: UNSAVED } },
  ]);
  await waitFor(() => expect(phone.readSettings().status).toBe("ready"));
  // The one that was on its way already arrives now, and still says that it is from Bob.
  slow.release();
  await Promise.all(sent);
  // Until Ann has seen something new, whatever would follow it has left as well.
  await phone.write(1, "ann");
  act(phone.refresh);
  await waitFor(() =>
    expect(phone.listTitles()).toEqual(["Message 4", "Message 3"]),
  );

  expect(sent).toHaveLength(1);
  expect(asked.slice(before).map(({ method }) => method)).toEqual([
    "GET",
    "GET",
    "GET",
    "GET",
  ]);
  expect(await readOnServer("ann")).toBe(true);
});

test("somebody else has signed in on another tab: nothing is changed for them, and this tab shows theirs", async () => {
  const { session, change, listTitles, readSettings, readOnServer, refresh } =
    await start();

  session.user = { id: "ann" };

  const saving = act(() => change(false));

  expect(await saving).toMatchObject({ status: "failed" });
  expect(await readOnServer("ann")).toBe(true);
  expect(await readOnServer("bob")).toBe(true);
  await waitFor(() => expect(listTitles()).toEqual(["Message 3"]));
  await waitFor(() => expect(readSettings().status).toBe("ready"));
  act(refresh);
});

const refuse = (status: number) => async () => new Response(null, { status });

test.each([401, 403])(
  "signed out on another tab: with %d, this tab shows nothing of the last person any more",
  async (status) => {
    const phone = await start();

    phone.line.carry = refuse(status);
    act(phone.refresh);
    await waitFor(() => {
      expect(phone.listTitles()).toBe("failed");
      expect(phone.readSettings()).toMatchObject({
        status: "failed",
        error: new Error(`https://acme.example/pong answered with ${status}`),
      });
    });
  },
);

test("a screen that opens after signing in again starts with nothing, and not with the old failure", async () => {
  const phone = openPhone();
  const bell = renderHook(() => phone.useInbox());
  const { carry } = phone.line;

  await waitFor(() => expect(bell.result.current.status).toBe("ready"));
  phone.line.carry = refuse(401);
  act(phone.refresh);
  await waitFor(() => expect(bell.result.current.status).toBe("failed"));
  phone.line.carry = carry;

  const screen = renderHook(() => phone.useSettings());

  expect(screen.result.current.status).toBe("loading");
  await waitFor(() => expect(screen.result.current.status).toBe("ready"));
});

test("a server that is down for a moment says nothing about who is signed in", async () => {
  const phone = await start();
  const { length } = phone.asked;

  phone.line.carry = refuse(503);
  act(phone.refresh);
  await waitFor(() => expect(phone.asked).toHaveLength(length + 2));
  await act(() => Promise.resolve());

  expect(phone.listTitles()).toEqual(["Message 2", "Message 1"]);
  expect(phone.readSettings().status).toBe("ready");
});

test("a change that the server refuses because nobody is signed in: the screen empties as well", async () => {
  const phone = await start();

  phone.line.carry = refuse(401);
  expect(await act(() => phone.change(false))).toMatchObject({
    status: "failed",
  });
  await waitFor(() => {
    expect(phone.readSettings().status).toBe("failed");
  });
});

test("one after the other signs in on another tab, and the bell follows each time", async () => {
  const phone = openPhone();

  await phone.write(1, "bob");
  await phone.write(1, "ann");

  const { result } = renderHook(() => phone.useInbox());

  for (const [id, title] of [
    ["bob", "Message 1"],
    ["ann", "Message 2"],
    ["bob", "Message 1"],
    ["ann", "Message 2"],
    ["bob", "Message 1"],
  ]) {
    phone.session.user = { id: `${id}` };
    act(phone.refresh);
    await waitFor(() =>
      expect(result.current).toMatchObject({
        status: "ready",
        items: [{ title }],
      }),
    );
  }
});

test("a server that names somebody else each time is not asked forever", async () => {
  const phone = openPhone();
  let count = 0;

  phone.line.carry = async () => {
    count += 1;

    if (count > 40) {
      return new Promise(() => {});
    }

    return Response.json({
      person: `visitor ${count}`,
      items: [],
      unseen: { count: 0 },
      more: false,
      all: {},
      each: {},
    });
  };

  const inbox = renderHook(() => phone.useInbox());
  const settings = renderHook(() => phone.useSettings());

  await waitFor(() => {
    expect(inbox.result.current.status).toBe("failed");
    expect(settings.result.current.status).toBe("failed");
  });

  const { length } = phone.asked;

  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  });

  expect(length).toBeLessThan(10);
  expect(phone.asked).toHaveLength(length);
  expect(inbox.result.current).toMatchObject({
    error: new Error(
      "https://acme.example/pong answers for somebody else each time",
    ),
  });
});
