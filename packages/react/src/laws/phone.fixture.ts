import { createTestPong } from "@priemskiyyy/pong/testing";
import { createPongReact } from "src/createPongReact";
import { ops, served, toPerson } from "src/laws/desk.fixture";
import type { PongReactOptions } from "src/types/PongReactOptions";

const now = new Date("2026-12-23T12:00:00Z");
const none: { tx: "none" } = { tx: "none" };

type Fetch = NonNullable<PongReactOptions["fetch"]>;
type Asked = { method: string; url: string; body: string; keepalive: boolean };

/** The real hooks and the real server, with nothing in between but a line that a test can hold or cut. */
export const openPhone = () => {
  const world = createTestPong(served, {
    now,
    people: { user: [toPerson("bob"), toPerson("ann")], team: [ops] },
  });

  const opened: string[] = [];
  const asked: Asked[] = [];

  /** Who is signed in, in this browser. */
  const session = { user: { id: "bob" } };

  /** What happens to a request on its way. By default, nothing. */
  const line: {
    carry: (answer: () => ReturnType<Fetch>) => ReturnType<Fetch>;
  } = { carry: (answer) => answer() };

  const fetch: Fetch = async (url, { signal: _signal, ...init }) => {
    const { method, body = "", keepalive } = init;

    asked.push({ method, url, body, keepalive });

    // Whoever is signed in when the request arrives, as with a cookie.
    return line.carry(() =>
      world.respond(new Request(url, init), { as: { user: session.user } }),
    );
  };

  const hooks = createPongReact<typeof served, "user">({
    url: "https://acme.example/pong",
    open: (link) => opened.push(link),
    fetch,
  });

  let last = 0;

  return {
    ...world,
    ...hooks,
    opened,
    asked,
    session,
    line,
    /** So many new messages, a minute apart. */
    write: async (count: number, to = "bob") => {
      for (let turn = 0; turn < count; turn += 1) {
        last += 1;
        await world.notify.chat.newMessage({ to: { id: to }, n: last }, none);
        await world.advance("1m");
      }
    },
  };
};
