import type { Session } from "src/store/Session";

/** What a worker has taken, with its lease. */
export const listTaken = ({ deliveries, check }: Session) => {
  check();

  return deliveries
    .list("state claimed", "state sending")
    .flatMap((delivery) => {
      const { lifecycle } = delivery;

      if (lifecycle.state !== "claimed" && lifecycle.state !== "sending") {
        return [];
      }

      return [{ delivery, lease: lifecycle.lease }];
    });
};
