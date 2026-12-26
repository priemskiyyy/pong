# @priemskiyyy/pong-react

Hooks for the inbox and the settings of [Pong](https://github.com/priemskiyyy/pong). Your app imports only types from the server, so a new notification on the server does not compile in the settings screen until it has a title there.

**Not ready for production.** Its tests run with real React 18.3 and 19.3 in jsdom, against the real `served.respond()`. In Relay, the example app of Chime, it ran in Chromium on 2026-12-25. No phone has run it yet.

## Install

```sh
pnpm add @priemskiyyy/pong @priemskiyyy/pong-react react
```

`@priemskiyyy/pong` is only there for its types.

## On the server

`served.respond()` answers the hooks. It takes a `Request` and returns a `Response`, so it fits into Next.js, Hono, Bun, Deno and everything else that speaks both. You say who is asking, from your own session:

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

Never take the person from the request itself. Whoever stands in `as` is the one whose inbox is read and whose switches are changed.

## In the app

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

`import type` matters: with it, nothing of the server ends up in the app.

### The inbox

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

`open()` marks an entry as seen and hands its link to your router. `unseen.clear()` marks everything as seen that this person could see, and not what came in while they looked.

### The settings

`listSettings()` turns the switches and your words into lists. `WORDS` has to name every channel and every notification that somebody can switch off:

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

Without the title of a notification, it does not compile:

```ts expect-error=TS2741
import type { SettingsWords } from "@priemskiyyy/pong-react";
import type { served } from "src/pong";

export const WORDS = {
  all: { inbox: "In the app", email: "Email" },
  each: { chat: {} },
} satisfies SettingsWords<typeof served, "user">;
```

After a `renamed`, the server also answers with the old names, because somebody has the app of last month. So take the names from `WORDS`, as `listSettings()` does. Whoever goes through `settings.each` by hand finds such a switch twice.

A change is on the screen at once. `change()` answers `{ status: "saved" }`, or `{ status: "failed", error }` after the switch went back to what the server knows.

## When somebody signs out

End the session on your server first, and then call `reset()`. It forgets everything, also what is still on its way, and asks again. The other way around, the server still knows the last person, and their inbox comes back.

If somebody forgets that call, no inbox gets mixed up. Every answer says whose it is, and the hooks drop what belongs to somebody else. If the server answers with 401 or 403, they show nothing of the last person any more, for example because somebody has signed out on another tab. A change that was meant for the last person is refused by the server.

What says whose it is, is a hash of the id, and not a secret: whoever knows your ids can find out which one it is. Only that person ever gets it.

## On a phone

It needs no DOM. Give it the whole address, and a `fetch` that says who is asking:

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

React Native has no event for "the app is in front again" that these hooks could hear. Call `refresh()` then, and when a push arrives.

## Good to know

- **Nothing is polled.** The hooks ask when a component first uses them, when the tab comes back into view, when the network is back, after a change, and when you call `refresh()`.
- **Two components share one copy.** Ten bells on a page are one request.
- **An old app and a new server.** Somebody has the app of last month on their phone. What it does not know is left out of `listSettings()`, and nothing breaks.
- **Server rendering.** On the server the hooks are `loading`, and no request leaves.
- **`useSettings` is not there?** Add `preferences()` to `plugins`. The type of `useSettings` says so.

## License

MIT
