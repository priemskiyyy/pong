# @priemskiyyy/pong-twilio

SMS for [Pong](https://github.com/priemskiyyy/pong) with [Twilio](https://www.twilio.com). One message, never twice, and a webhook tells Pong what became of it.

**Not ready for production.** It never sent a real SMS. It was tested with the real SDK, `twilio` 6.4, against a small server that stands in for Twilio. How that one answers was taken from the code of the SDK and from what can be found about the API, and it was never compared with the real one. The signature of the webhook is checked by the real SDK, with requests that the tests signed themselves.

## Install

```sh
pnpm add @priemskiyyy/pong @priemskiyyy/pong-twilio twilio
```

## Set it up

```ts
// src/channels.ts
import { twilio } from "@priemskiyyy/pong-twilio";
import Twilio from "twilio";

export const WEBHOOK = "https://acme.example/webhooks/twilio";

export const channels = {
  sms: twilio({
    client: () => Twilio(process.env.TWILIO_SID, process.env.TWILIO_TOKEN),
    from: "+15557122661",
    statusCallback: WEBHOOK,
  }),
};
```

- `from` is a number of yours, or a name such as `"Acme"` where the country allows it. A messaging service that chooses one of your numbers is `from: { messagingServiceSid: "MG..." }`.
- `import Twilio from "twilio"`, without braces. With them it compiles, and Node does not find it.
- The types of Twilio only compile with `skipLibCheck: true`, or with `@types/jsonwebtoken`. That is so without Pong as well.
- `client` is only called when something is really sent, and then once for the whole process, because each client opens connections of its own. With `development()`, and in tests, nobody needs a token.

```ts
// src/pong.ts
import { link, memory, Pong, secret, secrets } from "@priemskiyyy/pong";
import { channels } from "src/channels";
import { vault } from "src/vault";
import { z } from "zod";

export const { notification, serve, confirm } = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { sms: "+15551234567" },
      })),
  },
  plugins: [secrets(vault)],
  mode: "live",
});

export const signIn = notification({
  kind: "urgent",
  to: "user",
  data: { code: secret(z.string()) },
  access: "everyone",
  channels: {
    sms: { content: ({ code }) => ({ text: `${code} is your code for Acme` }) },
  },
  content: () => ({
    title: "Your code",
    text: "",
    opens: link("https://acme.example/sign-in"),
  }),
  expires: "10m",
});
```

Without words of its own, an SMS is the title and the link. The text is left out, because every 160 characters cost one more SMS, and with an emoji every 70.

**A number needs a `+` and its country.** Twilio reads `5551234567` as a number of its own country, and then a stranger gets the message. So one without it never leaves, and is `failed`, `refused`.

## What became of it

```ts
import { twilioWebhook } from "@priemskiyyy/pong-twilio";
import { WEBHOOK } from "src/channels";
import { confirm } from "src/pong";
import Twilio from "twilio";

export const POST = twilioWebhook({
  authToken: process.env.TWILIO_TOKEN ?? "",
  url: WEBHOOK,
  validate: Twilio.validateRequest,
  confirm: confirm.sms,
});
```

`url` is the same address that `twilio()` got. It is part of what Twilio signs, and a server behind a proxy does not know it.

| Twilio says                                               | Pong writes down                                                                                                           |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| it took the message                                       | `submitted`                                                                                                                |
| `delivered`                                               | `delivered`                                                                                                                |
| `undelivered`, `failed`                                   | `failed`, `refused`                                                                                                        |
| the same, because somebody answered "STOP"                | `failed`, `unwanted`. This notification sends this person no more SMS, until they switch it on. That needs `preferences()` |
| 21211 or 21614 at once: no number, or no phone for an SMS | `failed`, `address-gone`, and `gone` of the person is called                                                               |
| another reason that is about this message                 | `failed`, `refused`                                                                                                        |
| 21610 at once: they answered "STOP" before                | the same                                                                                                                   |
| something about the token, the account or the sender      | it waits, and the `threw` event says why. No message is lost because of a token                                            |
| it broke, or the connection did                           | `indeterminate`. It may have arrived, so it is not sent again                                                              |

- An answer without a code of Twilio is from a proxy in between, so the message waits.
- Without the right signature, the answer is 401 and nothing happens. The body has to arrive as it was sent, so put nothing in front that parses it.
- **An SMS that did not arrive never makes a number dead.** Twilio uses the same codes for a phone that is off and for one that does not exist, and warns that they can change. Look at `explain()` if a number never works.
- **"STOP" ends every SMS from this sender, and "START" allows them again.** Twilio keeps that list for each number, so somebody with two of them still gets SMS on the other one. Pong does not hear "START". So after it, the person switches SMS on in your settings, too: `prefer({ to, channels: { sms: true } })`. What is `urgent`, such as a code, is always tried. Without `preferences()`, there is no such switch, and this notification never tries SMS for them again. So add it if you send more than codes.
- If the webhook is faster than the answer to the request itself, it asks Pong again for up to seven seconds.

## Good to know

- **Old codes do not arrive.** Twilio hears how long a message is worth something, and drops it after that. It counts whole seconds, and no more than ten hours.
- **When nobody knows.** Twilio has no key that would tell it that two requests are the same message. So Pong says `indeterminate` instead of guessing.
- **News.** A message with a link to leave has it as its last line, after the word "Unsubscribe", because nobody can answer "STOP" to a name. That word is English in every language.
- **Other channels of Twilio.** An address such as `whatsapp:+15551234567` is handed on as it is. Nobody tried that yet.
- **Speed.** If you know how many Twilio takes from you, say so with `rate: "10/s"`.

## License

MIT
