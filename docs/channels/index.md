---
description: "Which package brings a message to which provider, the versions each was tested with, and what a provider can and cannot tell you."
---

# Choose a channel

A channel hands a message to a provider and says what came back. Each package below is one channel, or a store, or a plugin. You bring the SDK, so you choose its version and see it in your lock file.

| For                         | Package                                                     | Bring                                                                                                                                           |
| --------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| emails                      | [`@priemskiyyy/pong-resend`](./resend)                      | `resend` `^6.32.0`, and `@types/react` `*` for its types                                                                                        |
| pushes                      | [`@priemskiyyy/pong-expo`](./expo)                          | `expo-server-sdk` `^5.0.0 \|\| ^6.0.0 \|\| ^7.0.0 \|\| ^8.0.0`                                                                                  |
| pushes to an app with Chime | [`@priemskiyyy/pong-chime`](./chime)                        | `expo-server-sdk` `^5.0.0 \|\| ^6.0.0 \|\| ^7.0.0 \|\| ^8.0.0`, `@priemskiyyy/chime` `>=0.1.0 <0.2` and `@priemskiyyy/pong-expo` `>=0.0.0 <0.1` |
| SMS                         | [`@priemskiyyy/pong-twilio`](./twilio)                      | `twilio` `^5.0.0 \|\| ^6.0.0`                                                                                                                   |
| messages in Slack           | [`@priemskiyyy/pong-slack`](./slack)                        | `@slack/web-api` `^7.0.1 \|\| ^8.0.0`                                                                                                           |
| the inbox in your app       | [`@priemskiyyy/pong-react`](/guide/inbox)                   | `react` `>=18.0.0 <20`                                                                                                                          |
| the store                   | [`@priemskiyyy/pong-postgres`](/running/postgres)           | `pg` or postgres.js, also with Drizzle. For its Effect entry, `effect` `>=4.2.0 <5`                                                             |
| tracing                     | [`@priemskiyyy/pong-opentelemetry`](/running/opentelemetry) | `@opentelemetry/api` `^1.3.0`                                                                                                                   |
| anything else               | [`channel()`](./your-own)                                   | whatever you call in `send`                                                                                                                     |

All of them need `@priemskiyyy/pong` `>=0.0.0 <0.1`. The core needs nothing, and `effect` `>=4.2.0 <5` only for its Effect entry.

## What a provider can tell you

The honest answer to "did it arrive?" depends on who carried it. Pong never says more than the provider did.

|        | Can it say `delivered`?                                  | If nobody knows whether it arrived                           | A code in it? | In one request |
| ------ | -------------------------------------------------------- | ------------------------------------------------------------ | ------------- | -------------- |
| Resend | yes, with a webhook                                      | the same request goes again with its key, for up to 24 hours | yes           | up to 100      |
| Expo   | no. A receipt says that Apple or Google took it, no more | not again. Expo has no key for a request                     | no            | up to 100      |
| Chime  | no, it goes with Expo                                    | not again                                                    | no            | up to 100      |
| Twilio | yes, with a webhook                                      | not again. Twilio has no key for a request                   | yes           | one            |
| Slack  | no                                                       | not again. Slack has no key for a request                    | no            | one            |

"Not again" ends as `indeterminate`. If a second message is better for you than a missing one, name another channel with `unless`: it goes if the first one failed or nobody knows. [Sending and explaining](/guide/sending) has all outcomes.

Resend and Expo were tried once with the real service, and the others were not. [Verification](/project/verification) says what they were tested against.
