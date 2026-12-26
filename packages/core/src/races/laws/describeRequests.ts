import type { Snapshot } from "src/races/types/Snapshot";

/** All requests in one line, for whoever reads a failure. */
export const describeRequests = ({ requests }: Snapshot) =>
  requests
    .map(
      ({ number, channel, ids, time, answer, key, owner }) =>
        `${number}: ${channel} ${ids.join("+")} at ${time} (${answer}, ${key}, ${owner})`,
    )
    .join(", ");
