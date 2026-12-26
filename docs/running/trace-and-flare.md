---
description: "Send what happened to every message to Trace as an event, and every error to Flare, with two small plugins and no package of their own."
---

# Trace and Flare

Every send, every outcome and every error is an event. `analytics()` and the `after` of a plugin hear all of them. That is enough for [Trace](https://github.com/priemskiyyy/trace) and [Flare](https://github.com/priemskiyyy/flare), so neither needs a package of its own.

`to.who` is the kind of person, as in `people`, and `to.id` is their id. An event never carries data, words or an address. Only the error of `threw` can, if your own code or a provider put one into it.

## What became of it, as an event in Trace

```ts
// src/tracked.ts
import { event, Trace } from "@priemskiyyy/trace";
import type { Destinations } from "@priemskiyyy/trace";
import { analytics } from "@priemskiyyy/pong";
import type { PongEvent } from "@priemskiyyy/pong";

const events = {
  "Notification Ended": event<{
    notification: string;
    channel: string;
    status: string;
  }>(),
};

/** Give it the destinations of your Trace. */
export const tracked = (destinations: Destinations) =>
  analytics({
    track: async (happened: PongEvent) => {
      // A team or a guest is nobody that Trace knows as a user.
      if (happened.type !== "outcome" || happened.to.who !== "user") {
        return;
      }

      const { notification, channel, outcome, to } = happened;
      const trace = new Trace({ events, destinations });

      trace.start();
      trace.user({ id: `${to.id}` });
      trace.track("Notification Ended", {
        notification: notification.name,
        channel,
        status: outcome.status,
      });

      await trace.flush();
      trace.dispose();
    },
  });
```

**One Trace for each event**, and not one for the server. A Trace belongs to one user, as in a browser. When it changes its user, it drops what still waits for a slow provider. On a server, the next event is somebody else's.

## Whatever threw, in Flare

```ts
// src/reported.ts
import type { Flare } from "@priemskiyyy/flare";
import { plugin } from "@priemskiyyy/pong";

/** Give it the Flare of your server. */
export const reported = (flare: Flare) =>
  plugin({
    name: "flare",
    after: (happened) => {
      if (happened.type !== "threw") {
        return;
      }

      const { notification, channel, error, to } = happened;

      flare.capture(error, {
        operation: "send a notification",
        tags: { notification: notification.name, channel, who: to.who },
        user: { id: `${to.id}` },
      });
    },
  });
```

**Add this one, too, if you add `tracked`.** As long as no plugin has an `after`, Pong prints every error to the console. From the first one on it prints none, because it cannot know what that plugin does with them. `tracked` leaves out `threw`, so alone it makes a wrong API key silent.

`after` hears what happened, and changes nothing. If it throws, the message goes anyway.

## Both

They are two plugins with two names, so they stand next to each other: `plugins: [tracked(destinations), reported(flare)]`.

Before the process ends, call `flare.flush()`. The worker waits for the plugins, and so for Trace.

Both were run with the real packages and the mock adapters that they ship, and never with a real provider behind them.
