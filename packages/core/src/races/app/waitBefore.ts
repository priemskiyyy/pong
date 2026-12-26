import type { StoreTransaction } from "src/types/StoreTransaction";

type Step = (label: string) => Promise<void>;

/** A transaction in which somebody else can come first before every single statement. */
export const waitBefore = (
  transaction: StoreTransaction,
  step: Step,
): StoreTransaction => {
  const wait =
    <Input extends unknown[], Output>(
      label: string,
      run: (...input: Input) => Promise<Output>,
    ) =>
    async (...input: Input) => {
      await step(label);

      return run(...input);
    };

  const { messages, deliveries, history, preferences, tokens, batches, pace } =
    transaction;

  return {
    lock: wait("lock a name", transaction.lock),
    messages: {
      insert: wait("insert a message", messages.insert),
      change: wait("change a message", messages.change),
      read: wait("read messages", messages.read),
      withKey: wait("find a key", messages.withKey),
      find: wait("find messages", messages.find),
      unfinished: wait("find unfinished messages", messages.unfinished),
      count: wait("count messages", messages.count),
    },
    deliveries: {
      write: wait("write a delivery", deliveries.write),
      remove: wait("remove a delivery", deliveries.remove),
      lock: wait("lock deliveries", deliveries.lock),
      tryLock: wait("try to lock deliveries", deliveries.tryLock),
      withMessages: wait("find deliveries", deliveries.withMessages),
      inGroup: wait("find a group", deliveries.inGroup),
      withReceipt: wait("find a receipt", deliveries.withReceipt),
      due: wait("take what is due", deliveries.due),
      unknown: wait("take what is unknown", deliveries.unknown),
      abandoned: wait("take what is abandoned", deliveries.abandoned),
      unconfirmed: wait("find who has no receipt", deliveries.unconfirmed),
      next: wait("look what is next", deliveries.next),
      inLine: wait("look at a line", deliveries.inLine),
      count: wait("count deliveries", deliveries.count),
      inbox: wait("read the inbox", deliveries.inbox),
      unseen: wait("find what is unseen", deliveries.unseen),
    },
    history: {
      add: wait("write history", history.add),
      read: wait("read history", history.read),
    },
    preferences: {
      read: wait("read preferences", preferences.read),
      write: wait("write a preference", preferences.write),
    },
    tokens: {
      take: wait("take a token", tokens.take),
      read: wait("read a token", tokens.read),
    },
    batches: {
      read: wait("read a batch", batches.read),
      write: wait("write a batch", batches.write),
      remove: wait("remove a batch", batches.remove),
    },
    pace: {
      read: wait("read the pace", pace.read),
      write: wait("write the pace", pace.write),
    },
    forget: wait("forget somebody", transaction.forget),
    cleanUp: wait("clean up", transaction.cleanUp),
  };
};
