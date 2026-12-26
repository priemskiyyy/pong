import type { Rows } from "src/development/types/Rows";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** Does the store still know anything of this? After `forget()`, it does not, and then the page may not either. */
export const isKnown = (
  { messages }: Rows,
  delivery: Pick<StoredDelivery, "messages">,
) => delivery.messages.some(({ id }) => messages.has(id));
