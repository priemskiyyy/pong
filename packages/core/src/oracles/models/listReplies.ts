import { isSameLetter } from "src/oracles/models/isSameLetter";
import type { PastWorld } from "src/oracles/types/PastWorld";

/** What `notify` may answer each time. The same message is new only once. */
export const listReplies = ({ events, lives }: PastWorld) =>
  events.flatMap((event, index) => {
    if (event.type !== "sent") {
      return [];
    }

    const isNew = lives.some(
      ({ letter, began }) =>
        began === index && isSameLetter(letter, event.letter),
    );

    if (isNew) {
      return [{ event: index, may: ["queued"] }];
    }

    if (event.only !== null) {
      return [{ event: index, may: ["queued", "duplicate"] }];
    }

    if (event.planned !== null) {
      return [{ event: index, may: ["moved", "duplicate"] }];
    }

    return [{ event: index, may: ["duplicate"] }];
  });
