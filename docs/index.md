---
description: "What Pong is: notifications for a TypeScript server. Describe one once, and it goes by push, email, SMS, Slack or inbox, and explains what came of it."
---

# What Pong is

Pong sends notifications from a TypeScript server. You describe a notification once. Pong decides when each channel goes, sends it, and explains what came of it.

::: warning Not ready for production
It is tested in memory and on Postgres 14 to 18, and against servers that stand in for the providers. Resend and Expo were also tried for real, and one email has reached a real mailbox. No push has reached a real phone yet, and no SMS has left it. [Verification](/project/verification) says exactly what was run, and what was not.
:::

[An email on a local page in five minutes](/getting-started), without a key, an account or a database.

## How it looks

<!--@include: ../README.md#look-->

## What it takes care of

<!--@include: ../README.md#care-->

## What it is not

- **No service.** It runs in your process and waits in your database. There is no account and no dashboard of ours.
- **No provider.** Resend, Expo, Twilio and Slack bring the message to its door. Pong decides what they get, and when.
- **No tool for marketing.** There are news, a yes before them and a link to leave. There are no campaigns and no A/B tests.
