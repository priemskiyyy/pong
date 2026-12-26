import type { StoreTransaction } from "src/types/StoreTransaction";

type Which = {
  which: "all" | { id: string };
  /** The newest item that the person could see. All means all without it, and otherwise that one and what is older. */
  until?: { id: string };
};

/** The messages in the inbox of this person that were seen just now. */
export const findSeen =
  (person: string, { which, until }: Which) =>
  async ({ deliveries, messages }: StoreTransaction) => {
    if (which === "all") {
      return messages.read(
        await deliveries.unseen({ person, until: until?.id ?? null }),
      );
    }

    const [delivery] = await deliveries.lock([which.id]);

    if (delivery?.person !== person || delivery.copy === null) {
      return [];
    }

    return messages.read(delivery.messages.map(({ id }) => id));
  };
