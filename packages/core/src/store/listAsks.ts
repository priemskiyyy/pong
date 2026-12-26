import type { Session } from "src/store/Session";

/** Those of a channel whose provider can still be asked, the earliest first. */
export const listAsks = ({ deliveries, check }: Session, channel: string) => {
  check();

  return deliveries
    .list(`asks ${channel}`)
    .flatMap((delivery) => {
      const { lifecycle } = delivery;

      if (lifecycle.state !== "done" || lifecycle.asks === null) {
        return [];
      }

      return [{ delivery, due: lifecycle.asks }];
    })
    .sort((one, other) => one.due - other.due);
};
