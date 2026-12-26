# @priemskiyyy/pong-expo

Pushes for [Pong](https://github.com/priemskiyyy/pong) with the push service of [Expo](https://docs.expo.dev/push-notifications/overview/), to every phone of a person. What is due together goes out in one request. A quarter of an hour later, Pong asks Expo what Apple and Google said, and your app hears which tokens are dead.

**Not ready for production.** It never sent a push to a real phone, and never read a real receipt. It was tested with the real SDK, `expo-server-sdk` 8.1, against a small server that was written from the code and the README of the SDK. On 25 December 2026, `pnpm run:real` talked to the real Expo. It took every field, said that a token is dead, and refused a wrong access token. The tests also pass with 5.0, 6.0, 6.1, 7.0, 7.2 and 8.0.

## Install

```sh
pnpm add @priemskiyyy/pong @priemskiyyy/pong-expo expo-server-sdk
```

## Set it up

```ts
// src/channels.ts
import { expo } from "@priemskiyyy/pong-expo";
import { Expo } from "expo-server-sdk";

export const channels = {
  push: expo({
    client: () =>
      new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN ?? "" }),
  }),
};
```

`client` is only called when something is really sent, or asked. With `development()`, and in tests, nobody needs a token.

An address is `{ token }`, as `getExpoPushTokenAsync()` returns it in the app. Give Pong all of them, and delete the dead ones when `gone` hears of them:

```ts
// src/pong.ts
import { link, memory, Pong } from "@priemskiyyy/pong";
import type { DeadAddress } from "@priemskiyyy/pong";
import { channels } from "src/channels";
import { db } from "src/db";
import type { UserId } from "src/ids";
import { z } from "zod";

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
  group: { by: ({ room }) => room.id, within: "2m" },
  content: ({ room, count }) => ({
    title: room.name,
    text: count === 1 ? "A new message" : `${count} new messages`,
    opens: link(`https://acme.example/rooms/${room.id}`),
  }),
});
```

The app finds the link in `data.url` when somebody taps the push. With `content` for this channel, a push can also say something else, and set the `badge` on an iPhone.

## With data of your own

`expo()` puts the link into `data.url`, and for `news` the link to unsubscribe into `data.unsubscribe`. If your app reads something else, take `sendWithExpo()`. It is all of the channel but its words, and `toData` decides what the app gets:

```ts
import { channel } from "@priemskiyyy/pong";
import { sendWithExpo } from "@priemskiyyy/pong-expo";
import type { PushWords } from "@priemskiyyy/pong-expo";
import { Expo } from "expo-server-sdk";

export const push = channel({
  ...sendWithExpo<PushWords, "page">({
    client: () => new Expo(),
    toData: ({ page }) => ({ page }),
  }),
  opens: "page",
  content: ({ title, text }) => ({ title, body: text }),
});
```

If `toData` returns `null`, no phone could read it, and the push is `failed`, `refused`. The same goes for data that leave no room for the words. If `toData` throws, that push waits and is tried again, the `threw` event says why, and the other pushes leave. An app with Chime needs none of this: [`@priemskiyyy/pong-chime`](https://github.com/priemskiyyy/pong/tree/main/packages/adapters/chime) does it.

## What Expo says, and what Pong writes down

| Expo says                                                                 | Pong writes down                                                 |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| a ticket with an id                                                       | `submitted`                                                      |
| `DeviceNotRegistered`, at once or later                                   | `failed`, `address-gone`, and `gone` hears of the token          |
| `MessageRateExceeded`, `ExpoError`, `ProviderError`, `InvalidCredentials` | at once: it waits and is tried again. Later: `failed`, `refused` |
| any other error about a push                                              | `failed`, `refused`                                              |
| status 401, 403, 429, or no connection in the first place                 | it waits and is tried again                                      |
| status 500 and above, or the connection breaks                            | `indeterminate`                                                  |
| a receipt that says `ok`                                                  | nothing. It stays `submitted`                                    |

With several phones, a message is `submitted` as soon as Expo took one of them, and `failed` only if it failed on all of them.

## Good to know

- **It never says `delivered`.** A receipt only says that Apple or Google took the push. Nobody tells whether a phone showed it, so Pong does not claim it. Pong asks for a receipt after a quarter of an hour, up to 100 people in one request, and again only as long as Expo has none.
- **When nobody knows, a push is not sent again.** Expo has no key for a request, so a second try could ring twice. If that is worse for you than a push that is missing, add another channel with `unless: "push"`.
- **How loud it is** depends on the `kind`. `urgent` is time-sensitive, `activity` rings, and `news` arrives without a sound. To break through at night on an iPhone, the app needs the entitlement for time-sensitive notifications.
- **A group replaces its last push** instead of filling the screen. For a phone that is off, Google keeps only four groups at a time, so somebody with five busy rooms can miss one until they open the app.
- **Long texts are cut**, because Apple and Google refuse more than 4 KiB.
- **Time.** `expires` goes along, so a phone that was off does not ring for a call that is over.
- **Two projects.** Expo takes only the phones of one project in a request. If yours has two, such as an app and its preview, Pong sends one request for each. That costs one request more every time.
- **Speed.** Expo takes 600 pushes a second for each project. Pong slows down when Expo says so. To stay below it from the start, write `rate: "6/s"`: that many requests with up to 100 pushes each.
- **A wrong access token loses nothing.** Pushes wait until it works again, and the `threw` event says why. So it does if Expo cannot be reached. Without a plugin that listens, it is printed. The keys of Apple and Google that you gave to Expo are different: if Expo only notices later that they are wrong, the push is already `failed`, `refused`.

## License

MIT
