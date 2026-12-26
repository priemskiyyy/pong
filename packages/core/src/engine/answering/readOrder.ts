import { isRecord } from "src/engine/values/isRecord";
import type { Order } from "src/types/internal/Order";
import type { Values } from "src/types/internal/Values";

const readId = (value: unknown) => {
  if (isRecord(value) && typeof value.id === "string") {
    return { id: value.id };
  }

  return null;
};

const readSeen = ({ which, until }: Values): Order | null => {
  const one = readId(which);
  const newest = readId(until);

  if (one !== null) {
    return { type: "seen", which: one };
  }

  if (which !== "all" || newest === null) {
    return null;
  }

  return { type: "seen", which, until: newest };
};

/** What the app wants to change. `null` if that makes no sense. */
export const readOrder = (body: Values): Order | null => {
  if (body.type === "seen") {
    return readSeen(body);
  }

  if (body.type !== "prefer") {
    return null;
  }

  const { all = {}, each = {} } = body;

  if (!isRecord(all) || !isRecord(each)) {
    return null;
  }

  return { type: "prefer", all, each };
};
