import type { Snapshot } from "src/effect/races/types/Snapshot";

/** A message is there once and on all of its channels, or not at all. */
export const findHalf = ({ found }: Snapshot) =>
  found.flatMap(({ id, post, inbox }, index) => {
    if (found.findIndex((other) => other.id === id) !== index) {
      return [`"${id}" is there twice`];
    }

    if (post === "missing" || inbox === "missing") {
      return [`"${id}" is on one channel only`];
    }

    return [];
  });
