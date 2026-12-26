import type { Snapshot } from "src/races/types/Snapshot";

/** Law 16: nothing is handed over once it is useless. */
export const findUseless = ({ requests }: Snapshot) =>
  requests.flatMap(({ number, time, expires }) => {
    if (time < expires) {
      return [];
    }

    return [
      `request ${number} left in minute ${time}, useless since ${expires}`,
    ];
  });
