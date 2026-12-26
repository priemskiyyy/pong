import { copyEvent } from "src/engine/copyEvent";
import { withPatience } from "src/engine/values/withPatience";
import type { Engine } from "src/types/internal/Engine";
import type { Watching } from "src/types/internal/Watching";
import type { PongEvent } from "src/types/PongEvent";

/** Hands every event to the plugins that watch. What throws while watching is heard, and stops nothing. Neither does what never comes back. */
export class Reporter {
  #watchers;
  #listen;
  #patience;
  #running;
  #listeners;

  /** Several engines of one app share `watching`, and whoever waits for one of them waits for all. */
  constructor(
    { app, environment }: Pick<Engine, "app" | "environment">,
    watching: Watching = { running: new Set(), listeners: [] },
  ) {
    this.#patience = environment.patience;
    this.#listen = app.listen;
    this.#running = watching.running;
    this.#listeners = watching.listeners;
    this.#watchers = app.plugins.flatMap(({ name, after }) => {
      if (after === null) {
        return [];
      }

      return [{ name, after }];
    });
  }

  /** For what comes with Pong. Unlike a plugin, it changes nothing: an error that no plugin hears is still printed. */
  listen = (handleEvent: (event: PongEvent) => void) => {
    this.#listeners.push(handleEvent);
  };

  report = (events: PongEvent[]) => {
    for (const event of events) {
      for (const handleEvent of this.#listeners) {
        handleEvent(event);
      }

      if (event.type === "threw" && this.#watchers.length === 0) {
        console.error(
          `pong: ${event.notification.name} on ${event.channel} threw`,
          event.error,
        );
      }

      for (const { name, after } of this.#watchers) {
        const running = withPatience(this.#patience, () =>
          this.#listen(after(copyEvent(event))),
        )
          .catch((error: unknown) =>
            console.error(`pong: the plugin "${name}" threw in after`, error),
          )
          .finally(() => this.#running.delete(running));

        this.#running.add(running);
      }
    }
  };

  /** Waits until every plugin has seen what was reported so far. Says if there was anything, because then a plugin may have sent something itself. */
  finish = async () => {
    const hasWaited = this.#running.size > 0;

    await Promise.all(this.#running);

    return hasWaited;
  };
}
