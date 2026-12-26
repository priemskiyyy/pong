import type { PongEvent } from "src/types/PongEvent";

/** A plugin may change what it gets, and nobody else sees that. An error stays the one that was thrown, because a copy would lose its class. */
export const copyEvent = (event: PongEvent): PongEvent => {
  if (event.type === "threw") {
    const { error, ...plain } = event;

    return { ...structuredClone(plain), error };
  }

  return structuredClone(event);
};
