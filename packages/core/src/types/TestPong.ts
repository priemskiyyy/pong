import type { Duration } from "src/types/Duration";
import type { AnyServed } from "src/types/internal/AnyServed";
import type { ChannelsOf } from "src/types/internal/ChannelsOf";
import type { TransactionOf } from "src/types/internal/TransactionOf";
import type { Trouble } from "src/types/Trouble";
import type { Webhooks } from "src/types/Webhooks";

/**
 * The same app with a clock you hold, made with `createTestPong()`. Nothing leaves the process.
 *
 * @example
 * ```ts
 * await world.notify.chat.newMessage({ to: bob, message, room }, { tx: "none" });
 * await world.advance("2h");
 * expect(world.outbox.email).toEqual([]);
 * ```
 */
export type TestPong<App extends AnyServed> = {
  notify: App["notify"];
  /** Throws inside: rolled back. */
  transaction: (
    run: (tx: TransactionOf<App>) => Promise<void>,
  ) => Promise<void>;
  /** The clock moves, and everything that is due on the way is sent. Before that, nothing is. */
  advance: (by: Duration) => Promise<void>;
  /** What each provider took. What it refused is not here: `explain` and `timeline` know about that. */
  outbox: {
    [Name in keyof ChannelsOf<App>]: ChannelsOf<App>[Name] extends {
      "~pong": {
        types?: { address: infer Address; content: infer Content } | undefined;
      };
    }
      ? { id: string; at: Date; address: Address; content: Content }[]
      : never;
  };
  confirm: Webhooks<ChannelsOf<App>>;
  unsubscribe: App["unsubscribe"];
  person: App["person"];
  /** What the hooks of the app talk to. A test can hand it to them, without a server. */
  respond: App["respond"];
  /** What happened so far, one line each, then `now`, and then what still waits. For a snapshot, or to read when a test fails. */
  timeline: () => Promise<string>;
  /** What the next request of a channel runs into. */
  next: { [Name in keyof ChannelsOf<App>]: (trouble: Trouble) => void };
};
