# @priemskiyyy/pong-resend

Emails for [Pong](https://github.com/priemskiyyy/pong) with [Resend](https://resend.com) and [React Email](https://react.email). What is due together goes out in one request, an email whose answer got lost is asked about again and still arrives once, and a webhook tells Pong what became of it.

**Not ready for production.** One email of it has reached a real mailbox, at Gmail on 25 December 2026. It never heard a real webhook. It was tested with the real SDK, `resend` 6.51, against a small server that stands in for Resend. On 25 December 2026, `pnpm run:real` sent emails with the real Resend, alone and in a batch, to the addresses that Resend has for tests. Where an answer got lost, Resend knew the key again and sent the email once. The tests also pass with 6.32, 6.36 and 6.40, except for those about a key that comes from a function. Those versions take only a text.

## Install

```sh
pnpm add @priemskiyyy/pong @priemskiyyy/pong-resend resend react-email react
```

## Set it up

One email for every notification that has none of its own:

```tsx
// src/Basic.tsx
import type { Shown } from "@priemskiyyy/pong";
import { Body, Button, Html, Text } from "react-email";

export const Basic = ({ title, text, link }: Shown) => (
  <Html>
    <Body>
      <Text>{title}</Text>
      <Text>{text}</Text>
      <Button href={link}>Open</Button>
    </Body>
  </Html>
);
```

```ts
// src/channels.ts
import { resend } from "@priemskiyyy/pong-resend";
import { render, toPlainText } from "react-email";
import { Resend } from "resend";
import { Basic } from "src/Basic";

export const client = () => new Resend(process.env.RESEND_API_KEY);

export const channels = {
  email: resend({
    client,
    from: "Acme <hi@acme.com>",
    react: { render, toPlainText },
    template: Basic,
  }),
};
```

`client` is only called when something is really sent. With `development()`, and in tests, nobody needs a key.

```ts
// src/pong.ts
import { link, memory, Pong } from "@priemskiyyy/pong";
import { channels } from "src/channels";
import { db } from "src/db";
import type { UserId } from "src/ids";
import { z } from "zod";

export const { notification, serve, confirm } = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: z.infer<typeof UserId>[]) => {
      const users = await db.users(ids);

      return users.map(({ email, ...user }) => ({
        ...user,
        addresses: { email },
      }));
    },
  },
  plugins: [],
  mode: "live",
});

export const invited = notification({
  kind: "activity",
  to: "user",
  data: { team: z.string() },
  access: "everyone",
  channels: { email: "now" },
  content: ({ team }) => ({
    title: `You are invited to ${team}`,
    text: "Say yes or no",
    opens: link("https://acme.example/invitations"),
  }),
});
```

## An email of its own

```tsx
import { link } from "@priemskiyyy/pong";
import { Html, Text } from "react-email";
import { notification } from "src/pong";
import { z } from "zod";

export const receipt = notification({
  kind: "activity",
  to: "user",
  data: { order: z.object({ id: z.string(), total: z.string() }) },
  access: "everyone",
  channels: {
    email: {
      content: ({ order }) => ({
        subject: `Your receipt for ${order.id}`,
        body: (
          <Html>
            <Text>You paid {order.total}.</Text>
          </Html>
        ),
        replyTo: "help@acme.com",
        attachments: [
          { name: "receipt.txt", content: new TextEncoder().encode(order.id) },
        ],
      }),
    },
  },
  content: ({ order }) => ({
    title: "Thank you",
    text: `You paid ${order.total}`,
    opens: link(`https://acme.example/orders/${order.id}`),
  }),
});
```

It becomes HTML and text right before it leaves, and that is written down. A second try sends exactly the same, also after a deploy that changed the email.

## What became of it

Add a webhook in the dashboard of Resend and choose `email.delivered`, `email.bounced`, `email.complained`, `email.failed` and `email.suppressed`. The handler takes a `Request` and returns a `Response`:

```ts
import { resendWebhook } from "@priemskiyyy/pong-resend";
import { client } from "src/channels";
import { confirm } from "src/pong";

export const POST = resendWebhook({
  client,
  secret: process.env.RESEND_WEBHOOK_SECRET ?? "",
  confirm: confirm.email,
});
```

| Resend says                                        | Pong writes down                                                                                                                |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `email.delivered`                                  | `delivered`                                                                                                                     |
| `email.bounced`, for good                          | `failed`, `address-gone`                                                                                                        |
| `email.bounced`, full mailbox or the words refused | `failed`, `refused`                                                                                                             |
| `email.failed`, `email.suppressed`                 | `failed`, `refused`                                                                                                             |
| `email.complained`                                 | `failed`, `complained`. This notification sends this person no more emails, until they switch it on. That needs `preferences()` |

- Without the right signature, the answer is 401 and nothing happens. The body has to arrive as it was sent, so put nothing in front that parses it.
- If the webhook is faster than the answer to the request itself, Pong does not know the email yet. Then the answer is 503, so that Resend comes again.
- Emails that something else sent through the same account are ignored.

## Good to know

- **Batches.** Up to 100 emails are one request. If one of them is not valid, the others still go.
- **Attachments.** Resend takes none in a batch, so an email with one goes alone. It has 30 seconds of its own, and nobody else waits for it.
- **Copies.** `cc` works, but nobody has tried what Resend says when only the copy bounces. It may look like the address of the person. Somebody with two addresses gets the email at each of them, and then the copy goes out twice as well.
- **When nobody knows.** Resend remembers a key for 24 hours. If the connection breaks, Pong sends the same request with the same key, and Resend sends nothing twice. After those 24 hours, Pong says `indeterminate` instead of guessing, but only about the emails that never got an answer.
- **A wrong key or a quota that is used up loses nothing.** Pong treats it like "too busy": the emails wait, and go when it works again. The `threw` event says why, and without a plugin that listens, it is printed. An email whose time is over is `dropped` by `expired`.
- **A sender that Resend refuses loses nothing either.** As long as the domain is not verified, or `from` is no address, the emails wait, and `threw` says so.
- **Speed.** If you know how many requests a second your account may make, say so with `rate: "2/s"`. Without it, Pong slows down when Resend says so.
- **The button to unsubscribe.** Every email with a link to leave has the headers for the button of the mail app.
- **Threads.** Emails of the same group carry the same `References` header, which mail apps use to put them together. Nobody has looked at that in a real mail app yet.
- **Tags.** Every email has the tag `notification` with the name of the notification. Characters that Resend does not take become `_`.

## License

MIT
