---
description: "Every mistake that Pong refuses to compile, with the message you get."
---

# Mistakes that do not compile

Each of these is a line of code that somebody could write, and what the compiler says about it. The list is made by a check that compiles all of them, on every change.

## The core

<<< ../../packages/core/contracts.messages.txt{txt}

## The hooks

<<< ../../packages/react/contracts.messages.txt{txt}

## The adapters

::: code-group

<<< ../../packages/adapters/postgres/contracts.messages.txt{txt} [Postgres]

<<< ../../packages/adapters/resend/contracts.messages.txt{txt} [Resend]

<<< ../../packages/adapters/expo/contracts.messages.txt{txt} [Expo]

<<< ../../packages/adapters/chime/contracts.messages.txt{txt} [Chime]

<<< ../../packages/adapters/twilio/contracts.messages.txt{txt} [Twilio]

<<< ../../packages/adapters/slack/contracts.messages.txt{txt} [Slack]

<<< ../../packages/adapters/opentelemetry/contracts.messages.txt{txt} [OpenTelemetry]

:::
