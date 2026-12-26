import type { Snapshot } from "src/races/types/Snapshot";

/** Law 9: a key is for one content only. */
export const findReusedKeys = ({ requests }: Snapshot) =>
  requests.flatMap((first) =>
    requests.slice(first.number).flatMap((second) => {
      const isSame =
        second.ids.join() === first.ids.join() &&
        second.batch?.ids.join() === first.batch?.ids.join();

      if (second.key !== first.key || isSame) {
        return [];
      }

      return [
        `request ${second.number} has the key of request ${first.number}, and other messages`,
      ];
    }),
  );
