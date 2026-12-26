import type { Snapshot } from "src/effect/races/types/Snapshot";

const ENDS = ["submitted", "indeterminate"];

/** Whoever heard "queued" and committed can rely on it. */
export const findLost = ({ isOver, orders, found }: Snapshot) =>
  orders.flatMap(({ id, state, answer }) => {
    if (state !== "committed" || answer === "nothing") {
      return [];
    }

    const message = found.find((one) => one.id === id);

    if (message === undefined) {
      return [`"${id}" was committed, and is not there`];
    }

    if (isOver && !ENDS.includes(message.post)) {
      return [`at the end, "${id}" is ${message.post}`];
    }

    return [];
  });
