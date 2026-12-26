# @priemskiyyy/pong-slack

Slack for [Pong](https://github.com/priemskiyyy/pong): one message in one channel, never twice, and not faster than Slack takes them.

**Not ready for production.** It never posted into a real Slack. It was tested with the real SDK, `@slack/web-api` 8.10, against a small server that stands in for Slack. How that one answers was taken from the code of the SDK, and the words for what went wrong from a copy of the documentation. None of it was compared with the real one.

## Install

```sh
pnpm add @priemskiyyy/pong @priemskiyyy/pong-slack @slack/web-api
```

Your app in Slack needs a bot token with the scope `chat:write`, and it has to be a member of the channel.

## Set it up

```ts
// src/channels.ts
import { slack } from "@priemskiyyy/pong-slack";
import { WebClient } from "@slack/web-api";

export const channels = {
  slack: slack({
    client: (settings) => new WebClient(process.env.SLACK_TOKEN, settings),
  }),
};
```

**Hand `settings` on.** Without them, the SDK asks up to ten times more by itself when a connection breaks. Slack has no key that would tell it that this is the same message, so it posts it again each time. Pong looks at the client, and does not post with one that would do that: the messages wait, and the `threw` event says what to change.

`client` is only called when something is really posted. With `development()`, and in tests, nobody needs a token.

```ts
// src/pong.ts
import { link, memory, Pong } from "@priemskiyyy/pong";
import { channels } from "src/channels";
import { z } from "zod";

export const { notification } = new Pong({
  store: memory(),
  channels,
  people: {
    // For a channel, the id that starts with C. For a person, the one that starts with U.
    team: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { slack: "C0123456789" },
      })),
  },
  plugins: [],
  mode: "live",
});

export const failed = notification({
  kind: "activity",
  to: "team",
  data: { order: z.string(), reason: z.string() },
  access: "everyone",
  channels: { slack: "now" },
  content: ({ order, reason }) => ({
    title: `Order ${order} failed`,
    text: reason,
    opens: link(`https://acme.example/orders/${order}`),
  }),
});
```

The title becomes bold, and then come the text and the link. What somebody typed stays text: a `<!channel>` in it calls nobody.

## A message of its own

```ts
import { link } from "@priemskiyyy/pong";
import { notification } from "src/pong";
import { z } from "zod";

export const paid = notification({
  kind: "activity",
  to: "team",
  data: { order: z.string() },
  access: "everyone",
  channels: {
    slack: {
      content: ({ order }) => ({
        text: `Order ${order} is paid`,
        blocks: [
          { type: "header", text: { type: "plain_text", text: order } },
          { type: "section", text: { type: "mrkdwn", text: "It is *paid*." } },
        ],
      }),
    },
  },
  content: ({ order }) => ({
    title: `Order ${order} is paid`,
    text: "",
    opens: link(`https://acme.example/orders/${order}`),
  }),
});
```

- With `blocks`, Slack shows only those. `text` is what the notification on a phone and a screen reader say, so it is required.
- Only `text` and `blocks` are sent. A `channel` or a `thread_ts` in there does nothing.
- Here you write the format of Slack yourself. Replace `&`, `<` and `>` in what somebody typed with `&amp;`, `&lt;` and `&gt;`, or use `plain_text`.

## What became of it

| Slack says                                                              | Pong writes down                                                                |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| it is posted                                                            | `submitted`, with the time that Slack gave it as the id                         |
| `channel_not_found`, `is_archived`                                      | `failed`, `address-gone`, and `gone` of the person is called                    |
| `not_in_channel`, a block that is wrong, and every word it learns later | `failed`, `refused`                                                             |
| too many messages                                                       | it waits as long as Slack says                                                  |
| something about the token, the app or the workspace                     | it waits, and the `threw` event says why. No message is lost because of a token |
| `internal_error`, a broken connection, an answer that is no answer      | `indeterminate`. It may be there, so it is not posted again                     |

The id is the `ts` of the message, and not the channel. Every plugin hears an id, and Pong tells nobody an address there. With the channel that `people` knows, `ts` finds the message. For a person, Slack posts into a channel of its own for the two of you, and Pong does not know which.

Slack never says later whether somebody saw a message, so there is no `delivered`.

## Good to know

- **A private channel** that your app is not in is `channel_not_found` as well. Invite the app before you delete the address.
- **Speed.** One message in a second for each channel, because that is the rule of Slack. If your app has another limit altogether, say so with `rate: "20/min"`.
- **Codes.** A notification with a `secret()` cannot go to Slack. It does not compile.
- **News.** A message with a link to leave has it as its last line, with the word "Unsubscribe". That word is English in every language.
- **Threads.** Messages of the same group do not become a thread.

## License

MIT
