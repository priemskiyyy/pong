import type { JsonObject } from "src/types/internal/JsonObject";
import type { Known } from "src/types/internal/Known";
import type { Kind } from "src/types/Kind";
import type { StoredBatch } from "src/types/StoredBatch";
import type { StoredDelivery } from "src/types/StoredDelivery";
import type { StoredEntry } from "src/types/StoredEntry";
import type { StoredMessage } from "src/types/StoredMessage";

/**
 * What a store can do inside one transaction. It reads and writes, and decides nothing. It sees its own changes and what others have committed, and never what they have not. `testStore()` has the tests that every store has to pass.
 *
 * @example
 * ```ts
 * const forget = (transaction: StoreTransaction) => transaction.forget(person);
 * ```
 */
export type StoreTransaction = {
  /** Holds a name until the transaction ends. Whoever wants the same name waits until then. */
  lock: (name: string) => Promise<void>;
  messages: {
    insert: (message: StoredMessage) => Promise<void>;
    /** Changes only the fields that are given. */
    change: (
      id: string,
      change: Partial<
        Pick<StoredMessage, "key" | "data" | "group" | "seen" | "trace">
      >,
    ) => Promise<void>;
    /** In the order in which they were inserted. */
    read: (ids: string[]) => Promise<StoredMessage[]>;
    /** The one that has this key. Nobody else changes it until the transaction ends. */
    withKey: (which: {
      names: string[];
      person: string;
      key: string;
    }) => Promise<StoredMessage | null>;
    /** Those that have all of this data, field by field, in the order in which they were inserted. `null` means: of all. Without those of which only the key is left. */
    find: (which: {
      names: string[] | null;
      person: string | null;
      data: JsonObject;
    }) => Promise<StoredMessage[]>;
    /** Like `find`, but only those that nobody has seen, or with a delivery that never left. Whoever opens a room asks this every time, so it must not read what was seen long ago. */
    unfinished: (which: {
      names: string[] | null;
      person: string | null;
      data: JsonObject;
    }) => Promise<StoredMessage[]>;
    /** How many were sent after this moment. */
    count: (which: {
      names: string[];
      person: string;
      after: number;
    }) => Promise<number>;
  };
  deliveries: {
    /** Inserts it, or puts it in the place of the one with the same id. */
    write: (delivery: StoredDelivery) => Promise<void>;
    remove: (id: string) => Promise<void>;
    /** Reads them, and nobody else changes them until the transaction ends. Always locks in the order of the people, and then of the ids, both compared as text, so that two transactions never wait for each other. */
    lock: (ids: string[]) => Promise<StoredDelivery[]>;
    /** Like `lock`, but leaves out what somebody else has locked. So it never waits, and may lock in any order. */
    tryLock: (ids: string[]) => Promise<StoredDelivery[]>;
    /** All that one of these messages is in, in the order in which they were inserted. */
    withMessages: (messages: string[]) => Promise<StoredDelivery[]>;
    /** Those of a group that are not done, or left after this moment. */
    inGroup: (which: {
      names: string[];
      person: string;
      channel: string;
      group: string;
      after: number;
    }) => Promise<StoredDelivery[]>;
    /** The one that a provider gave this id, for one of its addresses. */
    withReceipt: (which: {
      channel: string;
      receipt: string;
    }) => Promise<StoredDelivery | null>;
    /** What waits and is due: `urgent` first, `news` last, and then the earliest. Locks it, and skips what somebody else has locked. */
    due: (which: {
      known: Known;
      kinds: Kind[];
      now: number;
    }) => Promise<StoredDelivery | null>;
    /** What waits, was due before this moment, and is known to nobody in this list. Not if something else of the same notification left on the same channel since then: somebody else knows it, and is still busy with the others. Locks and skips like `due`. */
    unknown: (which: {
      known: Known[];
      before: number;
    }) => Promise<StoredDelivery | null>;
    /** Somebody took it, and the lease ran out. Locks and skips like `due`. */
    abandoned: (which: { now: number }) => Promise<StoredDelivery | null>;
    /** Those of a channel that are done and whose provider can be asked now, the earliest first. Locks and skips like `due`. */
    unconfirmed: (which: {
      channel: string;
      now: number;
      max: number;
    }) => Promise<StoredDelivery[]>;
    /** When something is due next: in each channel, among what is known to nobody, when the next lease runs out, and when the provider of each of these channels can be asked. */
    next: (which: { known: Known[] }) => Promise<{
      known: { channel: string; due: number }[];
      unknown: number | null;
      lease: number | null;
      asks: { channel: string; due: number }[];
    }>;
    /** Who stands first in a line, the last place that is taken, and how many have a smaller place than `before`, or stand there at all if that is `null`. Only those that wait or are being prepared. */
    inLine: (which: { line: string; before: number | null }) => Promise<{
      first: string | null;
      last: number | null;
      ahead: number;
    }>;
    /** How many are leaving right now, or left after this moment. */
    count: (which: {
      person: string;
      channel: string;
      after: number;
    }) => Promise<number>;
    /** Those with a `copy` that left, the newest first. `seen` is when the last of its messages was seen, or `null` if one was not. */
    inbox: (which: {
      person: string;
      before: string | null;
      max: number;
    }) => Promise<{
      items: { delivery: StoredDelivery; seen: number | null }[];
      unseen: number;
    }>;
    /** The messages in the inbox of this person that nobody has seen. With `until`, only those of that delivery and of the older ones, and none if it is not in there. */
    unseen: (which: {
      person: string;
      until: string | null;
    }) => Promise<string[]>;
  };
  history: {
    add: (entries: StoredEntry[]) => Promise<void>;
    /** In the order in which they were added. */
    read: (messages: string[]) => Promise<StoredEntry[]>;
  };
  preferences: {
    /** What this person chose. The name `"*"` is the big switch of a channel. */
    read: (
      person: string,
    ) => Promise<{ name: string; channel: string; wanted: boolean }[]>;
    write: (preference: {
      person: string;
      name: string;
      channel: string;
      wanted: boolean;
    }) => Promise<void>;
  };
  /** The links to leave. One person has one for each notification and channel. */
  tokens: {
    /** Keeps the token, or answers the one that is there already. */
    take: (link: {
      token: string;
      person: string;
      name: string;
      channel: string;
    }) => Promise<string>;
    read: (
      token: string,
    ) => Promise<{ person: string; name: string; channel: string } | null>;
  };
  /** Many deliveries in one request. Whoever reads or writes one holds the lock with the name `batch ${id}`. */
  batches: {
    read: (id: string) => Promise<StoredBatch | null>;
    /** Inserts it, or puts it in the place of the one with the same id. */
    write: (batch: StoredBatch) => Promise<void>;
    remove: (id: string) => Promise<void>;
  };
  /** The speed of a channel, or of one address. `free` is when the next message may leave. */
  pace: {
    read: (name: string) => Promise<{ free: number }>;
    write: (pace: {
      name: string;
      free: number;
      person: string | null;
    }) => Promise<void>;
  };
  /** Deletes everything about this person, and also what somebody writes about them while it waits for a lock: first the locks, then the deletes. Answers which of their deliveries were in the request of a batch, because the batch still knows what became of them. */
  forget: (person: string) => Promise<{ delivery: string; batch: string }[]>;
  /**
   * Cleans up what is over, no more than `max` of each kind, and answers how many there were. It waits for nobody: what somebody else has locked is left for the next time.
   *
   * - A message for which nothing waits, and that was sent before `messages` and had no news since: its data, its group, its history and its deliveries are deleted, and its key stays. A delivery stays as long as one of its messages does.
   * - A message of which only the key is left, since before `keys`: it is deleted.
   * - A speed that was free again before `messages`: it is deleted.
   * - A batch that nobody has written since `messages`, and that is not in the request of any delivery any more: it is deleted. As long as somebody waits for it, it stays, however old it is, or nobody could ask about them again. One that was never sealed (`open` or `void`) has to be older than `keys` as well: its server may only sleep, and then its members come later.
   */
  cleanUp: (which: {
    now: number;
    messages: number;
    keys: number;
    max: number;
  }) => Promise<{
    messages: number;
    keys: number;
    paces: number;
    batches: number;
  }>;
};
