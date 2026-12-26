# @priemskiyyy/pong-chime

Pushes for [Pong](https://github.com/priemskiyyy/pong) that open the right page of an app with [Chime](https://github.com/priemskiyyy/chime). The server and the app share one schema of the pages, so a push that the app cannot open never leaves.

**Not ready for production.** It never sent a push to a real phone. It was tested with the real SDK of Expo against a small server that was written from the code and the README of that SDK, and the real `decodeEnvelope()` of Chime reads what arrives there.

## Install

```sh
pnpm add @priemskiyyy/pong @priemskiyyy/pong-chime @priemskiyyy/pong-expo @priemskiyyy/chime expo-server-sdk
```

Expo carries the pushes, with everything that [`@priemskiyyy/pong-expo`](https://github.com/priemskiyyy/pong/tree/main/packages/adapters/expo) knows about it: batches, receipts and dead tokens.

## Set it up

The pages of the app, in a file that the server and the app share:

```ts
// src/pages.ts
import { notification } from "@priemskiyyy/chime/protocol";
import { z } from "zod";

export const schema = {
  room: notification({ schema: z.object({ id: z.string() }) }),
  invoice: notification({ schema: z.object({ number: z.number() }) }),
};
```

The app gives it to its Chime: `new Chime({ schema, ... })`. The server gives it to `pages()`, with a link for the channels that open no app:

```ts
// src/pong.ts
import { memory, pages, Pong } from "@priemskiyyy/pong";
import type { DeadAddress } from "@priemskiyyy/pong";
import { chime } from "@priemskiyyy/pong-chime";
import { Expo } from "expo-server-sdk";
import { db } from "src/db";
import type { UserId } from "src/ids";
import { schema } from "src/pages";
import { z } from "zod";

export const app = pages(schema, {
  room: ({ id }) => `https://acme.example/rooms/${id}`,
  invoice: ({ number }) => `https://acme.example/invoices/${number}`,
});

const channels = {
  push: chime({
    client: () =>
      new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN ?? "" }),
  }),
};

export const { notification, serve } = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: z.infer<typeof UserId>[]) => {
      const users = await db.users(ids);
      const devices = await db.devices(ids);

      return users.map((user) => ({
        ...user,
        addresses: { push: devices.get(user.id) },
        gone: async ({ address }: DeadAddress<typeof channels>) => {
          await db.deleteDevice(address);
        },
      }));
    },
  },
  plugins: [],
  mode: "live",
});

export const written = notification({
  kind: "activity",
  to: "user",
  data: { room: z.object({ id: z.string(), name: z.string() }) },
  access: "everyone",
  channels: { push: "now" },
  content: ({ room }) => ({
    title: room.name,
    text: "A new message",
    opens: app.room(room),
  }),
});
```

An address is `{ token }`, as `getExpoPushTokenAsync()` returns it in the app.

A plain link cannot be opened by the app, so it does not compile here:

```ts expect-error=TS2322
import { link } from "@priemskiyyy/pong";
import { notification } from "src/pong";

export const wrong = notification({
  kind: "activity",
  to: "user",
  data: {},
  access: "everyone",
  channels: { push: "now" },
  content: () => ({
    title: "",
    text: "",
    opens: link("https://acme.example"),
  }),
});
```

## What the app gets

| In the envelope of Chime | Where it comes from                                                              |
| ------------------------ | -------------------------------------------------------------------------------- |
| `type`                   | the name of the page                                                             |
| `data`                   | the data of the page, and only the fields that its schema takes                  |
| `event.id`               | the key of this push. It stays the same if the push has to be sent a second time |
| `expires.at`             | `expires` of the notification                                                    |

The envelope is at `data.chime`. For `news` there is `data.unsubscribe` next to it, a link that needs no sign-in.

## Good to know

- **Only what the page needs leaves the server.** `app.room(room)` takes the whole room, and the schema decides what a phone gets. Its members and their emails stay where they are.
- **The schema of a page has to drop what it does not know.** `z.object()` and `v.object()` do. ArkType and `z.looseObject()` hand it on, so nobody could tell what the page needs, and the whole room would leave. Pong refuses that before anything is sent. With ArkType, write `type({ "+": "delete", id: "string" })`.
- **The schema of a page has to answer at once.** The phone checks it while the app opens, so Pong refuses one with async checks.
- **A schema has to read the same thing twice.** The server checks the page, and the phone checks it again. A schema that gives fields other names would fail there, so Pong refuses it before anything is sent, and the `threw` event says which page it was.
- **A page is at most 4 KiB**, together with the words. Long words are cut to make room, and a page that leaves less than about 100 bytes for them is `failed`, `refused`.
- **An app that is older than the server** does not know a new page. Its Chime reports the push as `unrecognized`, and the words are on the screen all the same.
- **Not here yet:** buttons in a push. Chime has them, and Pong does not know what somebody tapped.

## License

MIT
