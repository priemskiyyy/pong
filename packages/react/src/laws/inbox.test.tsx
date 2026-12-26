// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { hold } from "src/laws/hold.fixture";
import { openPhone } from "src/laws/phone.fixture";
import type { InboxView } from "src/types/InboxView";
import { afterEach, expect, test } from "vitest";

afterEach(cleanup);

const read = (view: InboxView) => {
  if (view.status !== "ready") {
    throw new Error(`The inbox is ${view.status}`);
  }

  return view;
};

const listTitles = (view: InboxView) =>
  read(view).items.map(({ title }) => title);

const start = async (count: number) => {
  const phone = openPhone();

  await phone.write(count);

  const { result, unmount } = renderHook(() => phone.useInbox());

  expect(result.current).toEqual({ status: "loading" });
  await waitFor(() => expect(result.current.status).toBe("ready"));

  return { ...phone, result, unmount };
};

test("the newest first, and a red number", async () => {
  const { result } = await start(3);
  const { items, unseen, more } = read(result.current);

  expect(items).toMatchObject([
    {
      notification: "chat.newMessage",
      title: "Message 3",
      text: "Look at this",
      link: "https://acme.example/messages/3",
      seen: null,
    },
    { title: "Message 2" },
    { title: "Message 1" },
  ]);
  expect(items[0]?.sent).toEqual(new Date("2026-12-23T12:02:00Z"));
  expect(unseen.count).toBe(3);
  expect(more).toEqual({ status: "none" });
});

test("an empty inbox is ready, and has nothing", async () => {
  const { result } = await start(0);

  expect(read(result.current)).toMatchObject({
    items: [],
    unseen: { count: 0 },
    more: { status: "none" },
  });
});

test("opening one: its link opens, the dot is gone at once, and no email goes for it", async () => {
  const { result, opened, asked, advance, outbox } = await start(2);

  act(() => read(result.current).items[0]?.open());

  // Before the server has said anything.
  expect(opened).toEqual(["https://acme.example/messages/2"]);
  expect(read(result.current).items[0]?.seen).toBeInstanceOf(Date);
  expect(read(result.current).unseen.count).toBe(1);

  await waitFor(() => expect(asked).toHaveLength(3));
  // The link may replace the whole page, and the browser sends it all the same.
  expect(asked[1]).toMatchObject({ method: "POST", keepalive: true });
  await advance("2h");

  expect(outbox.email).toMatchObject([{ content: { title: "Message 1" } }]);

  act(() => read(result.current).items[0]?.open());

  expect(opened).toHaveLength(2);
  // Already seen, so there is nothing to say.
  expect(asked).toHaveLength(3);
});

test("clearing the red number says nothing about what came in the meantime", async () => {
  const { result, write, advance, outbox } = await start(2);

  await write(1);
  act(() => read(result.current).unseen.clear());

  expect(read(result.current).unseen.count).toBe(0);
  await waitFor(() =>
    expect(listTitles(result.current)).toEqual([
      "Message 3",
      "Message 2",
      "Message 1",
    ]),
  );
  expect(read(result.current).unseen.count).toBe(1);
  await advance("2h");

  expect(outbox.email).toMatchObject([{ content: { title: "Message 3" } }]);
});

test("page after page, until there is none", async () => {
  const { result } = await start(45);

  expect(read(result.current).items).toHaveLength(20);

  for (const count of [40, 45]) {
    const { more } = read(result.current);

    if (more.status !== "ready") {
      throw new Error(`more is ${more.status}`);
    }

    act(more.load);

    expect(read(result.current).more).toEqual({ status: "loading" });
    await waitFor(() => expect(read(result.current).items).toHaveLength(count));
  }

  expect(read(result.current).more).toEqual({ status: "none" });
  expect(new Set(listTitles(result.current)).size).toBe(45);
});

test("an older page that does not come can be asked for again, and the rest stays", async () => {
  const { result, line } = await start(25);
  const { carry } = line;
  const { more } = read(result.current);

  line.carry = async () => {
    throw new TypeError("Failed to fetch");
  };

  if (more.status !== "ready") {
    throw new Error(`more is ${more.status}`);
  }

  act(more.load);

  await waitFor(() =>
    expect(read(result.current).more).toMatchObject({ status: "failed" }),
  );
  expect(read(result.current).items).toHaveLength(20);

  const failed = read(result.current).more;

  if (failed.status !== "failed") {
    throw new Error(`more is ${failed.status}`);
  }

  expect(failed.error.message).toContain("Failed to fetch");
  line.carry = carry;
  act(failed.retry);

  await waitFor(() => expect(read(result.current).items).toHaveLength(25));
});

test("a new message moves nothing twice: an older page after a refresh is still the older page", async () => {
  const { result, write, refresh } = await start(25);

  await write(1);
  act(refresh);

  const { more } = read(result.current);

  if (more.status !== "ready") {
    throw new Error(`more is ${more.status}`);
  }

  act(more.load);

  await waitFor(() => expect(read(result.current).items).toHaveLength(26));

  const titles = listTitles(result.current);

  expect(titles[0]).toBe("Message 26");
  expect(new Set(titles).size).toBe(26);
});

test("a refresh takes nothing away: the older pages stay below", async () => {
  const { result, write, refresh } = await start(45);
  const { more } = read(result.current);

  if (more.status !== "ready") {
    throw new Error(`more is ${more.status}`);
  }

  act(more.load);
  await waitFor(() => expect(read(result.current).items).toHaveLength(40));
  await write(1);
  act(refresh);

  await waitFor(() => expect(listTitles(result.current)[0]).toBe("Message 46"));

  const titles = listTitles(result.current);

  expect(titles).toHaveLength(41);
  expect(new Set(titles).size).toBe(41);
  expect(read(result.current).more.status).toBe("ready");
});

test("away for long: what came is more than a page, and nothing is missing in between", async () => {
  const { result, write, refresh } = await start(5);

  await write(30);
  act(refresh);

  await waitFor(() => expect(listTitles(result.current)[0]).toBe("Message 35"));
  expect(listTitles(result.current).at(-1)).toBe("Message 16");

  const { more } = read(result.current);

  if (more.status !== "ready") {
    throw new Error(`more is ${more.status}`);
  }

  act(more.load);

  await waitFor(() => expect(read(result.current).items).toHaveLength(35));
  expect(listTitles(result.current)).toEqual(
    Array.from({ length: 35 }, (_, index) => `Message ${35 - index}`),
  );
});

test("an older page that was asked for below another list is not put below this one", async () => {
  const { result, write, refresh, line } = await start(25);
  const slow = hold<Awaited<ReturnType<typeof line.carry>>>();
  const { carry } = line;
  const { more } = read(result.current);

  if (more.status !== "ready") {
    throw new Error(`more is ${more.status}`);
  }

  line.carry = slow.delay;
  act(more.load);
  await waitFor(() => expect(slow.count()).toBe(1));
  line.carry = carry;
  await write(30);
  act(refresh);
  await waitFor(() => expect(listTitles(result.current)[0]).toBe("Message 55"));
  await act(async () => {
    slow.release();
    await Promise.resolve();
  });

  // It asks again, for what really comes next.
  await waitFor(() => expect(read(result.current).items).toHaveLength(40));
  expect(listTitles(result.current)).toEqual(
    Array.from({ length: 40 }, (_, index) => `Message ${55 - index}`),
  );
});

const load = (view: InboxView) => {
  const { more } = read(view);

  if (more.status !== "ready") {
    throw new Error(`more is ${more.status}`);
  }

  act(more.load);
};

test.each(["never comes", "comes much later"])(
  "away from the screen and back, and an older page that was on its way %s: it can be asked for again",
  async (when) => {
    const { result, unmount, useInbox, line } = await start(45);
    const slow = hold<Awaited<ReturnType<typeof line.carry>>>();
    const { carry } = line;

    line.carry = slow.delay;
    load(result.current);
    await waitFor(() => expect(slow.count()).toBe(1));
    line.carry = carry;
    unmount();
    await act(() => Promise.resolve());

    if (when === "comes much later") {
      await act(async () => {
        slow.release();
        await Promise.resolve();
      });
    }

    const again = renderHook(() => useInbox());

    await waitFor(() => expect(again.result.current.status).toBe("ready"));
    load(again.result.current);
    await waitFor(() =>
      expect(read(again.result.current).items).toHaveLength(40),
    );
  },
);

test("an older page that failed is not on the screen any more after coming back", async () => {
  const { result, unmount, useInbox, line } = await start(45);
  const { carry } = line;

  line.carry = async () => new Response(null, { status: 503 });
  load(result.current);
  await waitFor(() => expect(read(result.current).more.status).toBe("failed"));
  line.carry = carry;
  unmount();
  await act(() => Promise.resolve());

  const again = renderHook(() => useInbox());

  await waitFor(() => expect(again.result.current.status).toBe("ready"));

  expect(read(again.result.current).more.status).toBe("ready");
});

test("a new message comes while an older page is on its way: both are there in the end", async () => {
  const { result, refresh, write, line, asked } = await start(45);
  const older = hold<Awaited<ReturnType<typeof line.carry>>>();
  const newer = hold<Awaited<ReturnType<typeof line.carry>>>();

  line.carry = older.delay;
  load(result.current);
  await waitFor(() => expect(older.count()).toBe(1));
  await write(1);
  line.carry = newer.delay;
  act(refresh);
  await waitFor(() => expect(newer.count()).toBe(1));
  act(() => older.release());
  await waitFor(() => expect(read(result.current).items).toHaveLength(40));
  act(() => newer.release());
  await waitFor(() => expect(read(result.current).items).toHaveLength(41));

  expect(asked).toHaveLength(3);
  expect(listTitles(result.current)[0]).toBe("Message 46");
});

const listDots = (view: InboxView) =>
  read(view).items.flatMap(({ title, seen }) => {
    if (seen !== null) {
      return [];
    }

    return [title];
  });

test("all read on the phone, and one more came: the other tab has as many dots as the red number says", async () => {
  const { result, refresh, write, person } = await start(25);

  await person({ user: { id: "bob" } }).seen("all");
  await write(1);
  act(refresh);
  await waitFor(() => expect(listTitles(result.current)[0]).toBe("Message 26"));

  expect(read(result.current).unseen.count).toBe(1);
  expect(read(result.current).items).toHaveLength(21);
  expect(listDots(result.current)).toEqual(["Message 26"]);
});

test("more is loaded than one answer holds, and it was read on the phone: no dot stays that the server does not have", async () => {
  const { result, refresh, write, person } = await start(125);
  const bob = person({ user: { id: "bob" } });

  for (const count of [40, 60, 80, 100, 120, 125]) {
    load(result.current);
    await waitFor(() => expect(read(result.current).items).toHaveLength(count));
  }

  const [oldest] = read(result.current).items.slice(-1);

  if (oldest === undefined) {
    throw new Error("There is nothing");
  }

  // One of the last ones, which no refresh brings again.
  await bob.seen({ id: oldest.id });
  act(refresh);
  await waitFor(() => expect(read(result.current).unseen.count).toBe(124));

  expect(listDots(result.current)).not.toContain("Message 1");
  expect(read(result.current).more.status).toBe("ready");

  await bob.seen("all");
  await write(1);
  act(refresh);
  await waitFor(() => expect(read(result.current).unseen.count).toBe(1));

  expect(listDots(result.current)).toEqual(["Message 126"]);
}, 30_000);

test("the first request fails: it says why, and can be repeated", async () => {
  const phone = openPhone();
  const { carry } = phone.line;

  await phone.write(1);
  phone.line.carry = async () => new Response("Who are you?", { status: 401 });

  const { result } = renderHook(() => phone.useInbox());

  await waitFor(() => expect(result.current.status).toBe("failed"));

  if (result.current.status !== "failed") {
    throw new Error("It worked");
  }

  expect(result.current.error.message).toContain("401");
  phone.line.carry = carry;
  act(result.current.retry);
  expect(result.current).toEqual({ status: "loading" });

  await waitFor(() => expect(result.current.status).toBe("ready"));
});

test("a refresh that fails takes nothing away", async () => {
  const { result, refresh, asked, line } = await start(2);
  const before = result.current;

  line.carry = async () => new Response("", { status: 503 });
  act(refresh);

  await waitFor(() => expect(asked).toHaveLength(2));
  await act(async () => {
    await Promise.resolve();
  });

  expect(result.current).toEqual(before);
});

test("an answer from before it was read does not bring the dot back", async () => {
  const { result, refresh, line, asked } = await start(1);
  const slow = hold<Awaited<ReturnType<typeof line.carry>>>();
  const later = hold<Awaited<ReturnType<typeof line.carry>>>();
  const { carry } = line;

  // The server has answered already, but the answer is on its way.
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

  act(() => read(result.current).items[0]?.open());
  await waitFor(() => expect(later.count()).toBe(1));
  await act(async () => {
    slow.release();
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
  });

  expect(read(result.current).unseen.count).toBe(0);
  expect(read(result.current).items[0]?.seen).toBeInstanceOf(Date);
});

test("the newer of two answers counts, whichever comes first", async () => {
  const { result, refresh, write, line } = await start(1);
  const slow = hold<Awaited<ReturnType<typeof line.carry>>>();
  const { carry } = line;

  line.carry = slow.delay;
  act(refresh);
  await waitFor(() => expect(slow.count()).toBe(1));
  line.carry = carry;
  await write(1);
  act(refresh);
  await waitFor(() => expect(read(result.current).items).toHaveLength(2));
  await act(async () => {
    slow.release();
    await Promise.resolve();
  });

  expect(read(result.current).items).toHaveLength(2);
});

test("everything is read while an older page is on its way: it has no dots either", async () => {
  const { result, line } = await start(25);
  const slow = hold<Awaited<ReturnType<typeof line.carry>>>();
  const { carry } = line;
  const { more, unseen } = read(result.current);

  if (more.status !== "ready") {
    throw new Error(`more is ${more.status}`);
  }

  line.carry = slow.delay;
  act(more.load);
  await waitFor(() => expect(slow.count()).toBe(1));
  line.carry = carry;
  act(unseen.clear);
  await waitFor(() => expect(read(result.current).unseen.count).toBe(0));
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    slow.release();
  });

  await waitFor(() => expect(read(result.current).items).toHaveLength(25));
  expect(
    read(result.current).items.filter(({ seen }) => seen === null),
  ).toEqual([]);
});

test("the server does not take it: the dot comes back", async () => {
  const { result, line } = await start(1);

  line.carry = async () => new Response("", { status: 503 });
  act(() => read(result.current).items[0]?.open());

  expect(read(result.current).unseen.count).toBe(0);
  await waitFor(() => expect(read(result.current).unseen.count).toBe(1));
  expect(read(result.current).items[0]?.seen).toBeNull();
});

test.each([
  { what: "a page", answer: () => new Response("<html>") },
  { what: "something else", answer: () => Response.json({ items: 4 }) },
  { what: "null", answer: () => Response.json(null) },
  {
    what: "a broken item",
    answer: () =>
      Response.json({
        person: "x",
        items: [{ id: "1" }],
        unseen: { count: 1 },
        more: false,
      }),
  },
  {
    what: "no time",
    answer: () =>
      Response.json({
        person: "x",
        items: [
          {
            id: "1",
            notification: "a.b",
            title: "",
            text: "",
            link: "",
            sent: "yesterday",
            seen: null,
          },
        ],
        unseen: { count: 1 },
        more: false,
      }),
  },
])(
  "somebody else answers at this url: it fails with a sentence, and breaks no screen: $what",
  async ({ answer }) => {
    const phone = openPhone();

    phone.line.carry = async () => answer();

    const { result } = renderHook(() => phone.useInbox());

    await waitFor(() =>
      expect(result.current).toMatchObject({
        status: "failed",
        error: new Error(
          "What answers at https://acme.example/pong is not served.respond()",
        ),
      }),
    );
  },
);

test("two screens ask once, and show the same", async () => {
  const phone = openPhone();

  await phone.write(1);

  const bell = renderHook(() => phone.useInbox());
  const page = renderHook(() => phone.useInbox());

  await waitFor(() => expect(page.result.current.status).toBe("ready"));

  expect(bell.result.current).toBe(page.result.current);
  expect(phone.asked).toHaveLength(1);
});

test("somebody comes back to the page: it asks again", async () => {
  const { result, write } = await start(1);

  await write(1);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });

  await waitFor(() => expect(read(result.current).items).toHaveLength(2));
});

test("the first request failed without a line: it works by itself once there is one", async () => {
  const phone = openPhone();
  const { carry } = phone.line;

  await phone.write(1);

  phone.line.carry = async () => {
    throw new TypeError("Failed to fetch");
  };

  const { result } = renderHook(() => phone.useInbox());

  await waitFor(() => expect(result.current.status).toBe("failed"));
  phone.line.carry = carry;
  act(() => {
    window.dispatchEvent(new Event("online"));
  });

  await waitFor(() => expect(result.current.status).toBe("ready"));
});

test("nobody looks any more: nothing asks, and nothing is kept", async () => {
  const { useInbox, asked, unmount, refresh } = await start(1);

  unmount();
  await Promise.resolve();
  refresh();
  document.dispatchEvent(new Event("visibilitychange"));
  await Promise.resolve();

  expect(asked).toHaveLength(1);

  const { result } = renderHook(() => useInbox());

  expect(result.current).toEqual({ status: "loading" });
  await waitFor(() => expect(result.current.status).toBe("ready"));
});
