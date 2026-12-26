# @priemskiyyy/pong-opentelemetry

OpenTelemetry for [Pong](https://github.com/priemskiyyy/pong): a delivery is a span in the trace of the request that sent it, however much later it goes, and on whatever server.

```
POST /rooms/design/messages            the request
└─ pong push chat.newMessage           a second later, by a worker
   └─ POST                             your instrumented fetch
```

**Not ready for production.** It was tested with the real SDK, `@opentelemetry/sdk-trace` 3.2, and its exporter for tests. One small app also sent its spans to a real Jaeger 2.23 on the same machine: what the worker did stood below the request of the server. No paid service has been tried.

## Install

```sh
pnpm add @priemskiyyy/pong @priemskiyyy/pong-opentelemetry @opentelemetry/api
```

It brings no SDK. Start the one you have as always, before the app.

## Set it up

```ts
// src/pong.ts
import * as api from "@opentelemetry/api";
import { memory, Pong } from "@priemskiyyy/pong";
import { opentelemetry } from "@priemskiyyy/pong-opentelemetry";

export const { notification } = new Pong({
  store: memory(),
  channels: {},
  people: {},
  plugins: [opentelemetry({ api })],
  mode: "live",
});
```

That is all. When you send, the trace of the active span is stored with the message. When a worker hands it to the provider, the span of that request is its child.

## What you see

| What happens                                                      | What is there                                                                                                                      |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| a message goes to a provider                                      | `pong push chat.newMessage`, a child of the request. Whatever the channel calls is inside                                          |
| a provider is busy, or nobody knows if it arrived, and it repeats | one span for each request, all of them children of the same one                                                                    |
| a group of messages goes as one                                   | one span. It belongs to the request of the newest message, and links to those of the others                                        |
| a batch                                                           | a span for each delivery, in its own trace, and one `pong email batch` that all of them link to. The call to the provider is in it |
| something is sent outside of any span                             | a span without a parent                                                                                                            |
| `plan()`, and what a plugin or a setting stops                    | nothing, because nothing went to a provider. `explain()` says why                                                                  |

Each span has these attributes:

| Attribute                            | Says                                                               |
| ------------------------------------ | ------------------------------------------------------------------ |
| `pong.channel`                       | `push`                                                             |
| `pong.notification`, `pong.kind`     | `chat.newMessage`, `activity`                                      |
| `pong.message.id`                    | the id that `notify` gave you, of the newest message               |
| `pong.message.count`                 | how many messages it speaks for                                    |
| `pong.address.count`                 | to how many addresses of the person it goes                        |
| `pong.delivery.id`, `pong.tries`     | which delivery, and how often in a row it did not work before      |
| `pong.reply`                         | `submitted`, `rejected`, `busy` or `unknown`                       |
| `error.type`, and the status `ERROR` | only for `rejected` and `unknown`. A busy provider is not an error |
| `pong.batch.id`, `pong.batch.size`   | only on the span of a batch                                        |

`submitted` means that the provider took it, and not that it arrived.

## What no span says

No span says who gets something, to which address, or what it says. The words of an error are not there either, because a provider can repeat an address in them. Send errors to where you look at errors, with the `threw` event.

## Good to know

- **It never stops a message.** If something in here breaks, the message goes anyway, once, and the console says what broke.
- **Sampling.** If nobody samples the request, a `ParentBased` sampler leaves its deliveries out as well.
- **What waits long.** A reminder for next week is a child of a request that is a week old. Some backends do not show a trace that grows for that long.
- **Only the `traceparent` is stored**, in the row of the message. `tracestate` and `baggage` are not, because baggage can say anything about anybody.
- **Before the process ends**, flush your SDK. `worker.run()` does not wait for spans.
- **Loading people, access and words** happens before the span starts. If your database is instrumented, those calls are traces of their own.
- **Effect.** Register the SDK for the whole process, and use `OtelTracer.layerGlobal` of `@effect/opentelemetry`. A provider that lives in a layer of its own is not found. The send has its own span there, `notify.chat.newMessage`, between the request and the delivery.
- **One of a kind.** Only one plugin can follow messages, because one trace is stored with each.

## License

MIT
