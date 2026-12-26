import type { StoredDelivery } from "@priemskiyyy/pong";
import type { openRow } from "src/rows/openRow";

/** The columns of what it waits for, put together again. */
export const toWaits = ({
  text,
  number,
}: ReturnType<typeof openRow>): StoredDelivery["waits"] => {
  const wakes = text("wakes");

  if (wakes === "time" || wakes === "channel") {
    return { for: wakes };
  }

  if (wakes === "line") {
    return { for: wakes, line: text("line"), place: number("line_place") };
  }

  throw new TypeError(`The column "wakes" holds "${wakes}"`);
};
