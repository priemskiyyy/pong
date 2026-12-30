---
name: build-inbox
description: "Use when an app with React or React Native shows notifications of `@priemskiyyy/pong`: an inbox with a bell and a number, marking entries as read, a settings screen with switches, answering the hooks on the server with `served.respond()`, and signing out. Uses `createPongReact`, `useInbox`, `useSettings` and `listSettings` of `@priemskiyyy/pong-react`. Not for declaring a notification, not for asking somebody's phone for the permission to ring, and not for toasts."
metadata:
  purpose: "Teach how to put the inbox and the switches of a person on a screen, so that nobody reads the inbox of somebody else, every notification has a switch with a title, and nothing of the server ends up in the app."
  type: framework
  library: "@priemskiyyy/pong-react"
  library_version: "0.2.0"
  framework: react
sources:
  - src/createPongReact.ts
  - src/listSettings.ts
  - src/types/InboxView.ts
  - src/types/SettingsWords.ts
  - src/types/PongReactOptions.ts
  - priemskiyyy/pong:packages/react/README.md
requires:
  - declare-notifications
---

# The inbox and the settings

## Rules

- `served.respond(request, { as })` is the whole server side. Take the person in `as` from your session, never from the request.
- Import `served` into the app with `import type`, and nothing else from the server.
- Look at `status` first. `loading`, `failed` and `ready` are three screens, and only `ready` has items or switches.
- Give the words of the settings screen with `satisfies SettingsWords<typeof served, "user">`. A new notification then does not compile until it has a title.
- When somebody signs out, end the session on the server first, and then call `reset()`. Call `refresh()` when a push arrives.
- Do not keep a copy of the answers in a store of your own. Two components that call the same hook share one request.

## Setup

A channel named `inbox` puts a message into the inbox, and `preferences()` keeps the switches:

```ts
// src/pong.ts
import { channel, link, memory, Pong, preferences } from "@priemskiyyy/pong";
import { channels } from "src/channels";
import { db } from "src/db";
import type { UserId } from "src/ids";
import { z } from "zod";

const { notification, serve } = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: z.infer<typeof UserId>[]) => {
      const users = await db.users(ids);

      return users.map(({ email, ...user }) => ({
        ...user,
        addresses: { inbox: user.id, email },
      }));
    },
  },
  plugins: [preferences()],
  mode: "live",
});

const written = notification({
  kind: "activity",
  to: "user",
  data: { room: z.object({ id: z.string(), name: z.string() }) },
  access: "everyone",
  channels: { inbox: "now", email: { after: "5m", unless: "seen" } },
  content: ({ room }) => ({
    title: room.name,
    text: "A new message",
    opens: link(`https://acme.example/rooms/${room.id}`),
  }),
});

export const served = serve({ chat: { written } });
```

One route for GET and POST answers all hooks:

```ts
// src/route.ts
import { served } from "src/pong";
import { readSession } from "src/session";

/** For GET and POST, for example as `app/pong/route.ts` in Next.js. */
export const handle = async (request: Request) => {
  const user = await readSession(request);

  if (user === null) {
    return new Response(null, { status: 401 });
  }

  return served.respond(request, { as: { user } });
};
```

In the app, once for each kind of person:

```ts
// src/notifications.ts
import { createPongReact } from "@priemskiyyy/pong-react";
import type { served } from "src/pong";
import { navigate } from "src/router";

export const { useInbox, useSettings, refresh, reset } = createPongReact<
  typeof served,
  "user"
>({ url: "/pong", open: navigate });
```

`open` is what your router does with the link of an entry.

## Core Patterns

### Show the inbox

```tsx
// src/Inbox.tsx
import { useInbox } from "src/notifications";

export const Inbox = () => {
  const inbox = useInbox();

  if (inbox.status === "loading") {
    return <p>Loading</p>;
  }

  if (inbox.status === "failed") {
    return <button onClick={inbox.retry}>Try again</button>;
  }

  const { items, unseen, more } = inbox;

  return (
    <section>
      <button onClick={unseen.clear}>Mark {unseen.count} as read</button>
      <ul>
        {items.map(({ id, title, text, seen, open }) => (
          <li key={id}>
            <button onClick={open}>
              {seen ? title : <strong>{title}</strong>} {text}
            </button>
          </li>
        ))}
      </ul>
      {more.status === "ready" ? (
        <button onClick={more.load}>Older</button>
      ) : null}
    </section>
  );
};
```

`open()` marks an entry as seen and hands on its link. Being seen counts everywhere: an email with `unless: "seen"` is not sent any more. `unseen.clear()` marks what this person could see, and not what came in while they looked.

`more` is a union as well: `none`, `ready` with `load`, `loading`, and `failed` with `retry`.

### Show the settings

```tsx
// src/Settings.tsx
import { listSettings } from "@priemskiyyy/pong-react";
import type { SettingsWords, Switch } from "@priemskiyyy/pong-react";
import { useSettings } from "src/notifications";
import type { served } from "src/pong";

const WORDS = {
  all: { inbox: "In the app", email: "Email" },
  each: { chat: { written: "New messages" } },
} satisfies SettingsWords<typeof served, "user">;

const Row = ({ title, isOn, change }: Switch) => (
  <label>
    <input type="checkbox" checked={isOn} onChange={() => change(!isOn)} />
    {title}
  </label>
);

export const Settings = () => {
  const view = useSettings();

  if (view.status === "loading") {
    return <p>Loading</p>;
  }

  if (view.status === "failed") {
    return <button onClick={view.retry}>Try again</button>;
  }

  const { all, each } = listSettings(view, WORDS);

  return (
    <form>
      <h2>Everything</h2>
      {all.map((one) => (
        <Row key={one.channel} {...one} />
      ))}
      {each.map(({ name, title, switches }) => (
        <fieldset key={name}>
          <legend>{title}</legend>
          {switches.map((one) => (
            <Row key={one.channel} {...one} />
          ))}
        </fieldset>
      ))}
    </form>
  );
};
```

What can be switched off is not up to the screen. A sign-in code is `urgent`, so it has no switch, and no title is asked for.

`change()` never throws. It answers `{ status: "saved" }`, or `{ status: "failed", error }` after the switch went back. Say so on the screen.

### On a phone

React Native needs the whole address, and a `fetch` that says who is asking:

```ts
import { createPongReact } from "@priemskiyyy/pong-react";
import type { served } from "src/pong";
import { navigate } from "src/router";
import { getToken } from "src/token";

export const { useInbox } = createPongReact<typeof served, "user">({
  url: "https://acme.example/pong",
  open: navigate,
  fetch: async (url, init) => {
    const token = await getToken();

    return fetch(url, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${token}` },
    });
  },
});
```

Call `refresh()` when the app comes back to the front, because React Native has no event for it that the hooks could hear.

### Test a screen with the real server

`respond()` takes a `Request`, so a test needs no port and no mock of the answers:

```ts
import { createPongReact } from "@priemskiyyy/pong-react";
import type { UserId } from "src/ids";
import { served } from "src/pong";
import type { z } from "zod";

export const createHooks = (user: { id: z.infer<typeof UserId> }) =>
  createPongReact<typeof served, "user">({
    url: "https://acme.example/pong",
    open: () => {},
    // jsdom has a signal of its own, and Node does not take it.
    fetch: async (url, { signal: _, ...init }) =>
      served.respond(new Request(url, init), { as: { user } }),
  });
```

## Common Mistakes

### CRITICAL The person comes from the request

Wrong: `as: { user: { id: new URL(request.url).searchParams.get("user") } }`.

Whoever changes the address reads the inbox of somebody else and switches off their notifications. Correct: the session, as in `src/route.ts` above, and 401 without one.

Source: priemskiyyy/pong:packages/react/README.md

### HIGH A value from the server in the app

Wrong: `import { served } from "src/pong"` in a component. The database, the keys and all notifications are in the bundle then.

Correct: `import type { served } from "src/pong"`. TypeScript does not report the other one, but the rule `@typescript-eslint/consistent-type-imports` does.

Source: src/createPongReact.ts

### HIGH Titles without `satisfies`

Wrong: `const WORDS = { all: { ... }, each: { ... } }` alone, or titles made from the names of the notifications.

`listSettings()` leaves out what has no title, so nobody can switch the new notification off, and nobody notices. Correct, and then this does not compile:

<!-- snippet: check -->

```ts no-check expect-error=TS2741
import type { SettingsWords } from "@priemskiyyy/pong-react";
import type { served } from "src/pong";

export const WORDS = {
  all: { inbox: "In the app", email: "Email" },
  each: { chat: {} },
} satisfies SettingsWords<typeof served, "user">;
```

Source: src/types/SettingsWords.ts

### HIGH Nothing happens when somebody signs out

Wrong: only going to the sign-in page. What the last person saw is still in memory.

The next answer says whose it is, and the hooks drop the rest. But until it is there, the old inbox can be on the screen. Correct: `reset()` in the function that signs out, after the server has ended the session:

```ts
import { reset } from "src/notifications";
import { endSession } from "src/session";

export const signOut = async () => {
  await endSession();
  reset();
};
```

Wrong as well: `reset()` first. It asks again at once, the server still knows the last person, and their inbox is back on the screen.

Without a session, the server has to answer with 401. Then the hooks show nothing of the last person on the other tabs either.

Source: src/createPongReact.ts

## Version

Targets `@priemskiyyy/pong-react` 0.2.0.
