import { plugin } from "src/index";

const HOUR = 60 * 60_000;

/** The hours that a clock on the wall shows there. Neither London nor Tokyo changes its clocks in winter. */
const AHEAD = new Map([
  ["Europe/London", 0],
  ["Asia/Tokyo", 9],
]);

/** What `quietHours({ from: "22:00", until: "08:00" })` does, written by a user who does not know it. */
export const quietByHand = () =>
  plugin({
    name: "quietHours",
    before: ({ now, notification, channel, to }) => {
      const hour = (now.getUTCHours() + (AHEAD.get(to.zone) ?? 0)) % 24;

      if (
        notification.kind === "urgent" ||
        channel.silent ||
        (hour >= 8 && hour < 22)
      ) {
        return { status: "go" };
      }

      const waiting = (hour >= 22 ? 32 - hour : 8 - hour) * HOUR;
      const sinceTheHour = now.getTime() % HOUR;

      return {
        status: "wait",
        until: new Date(now.getTime() + waiting - sinceTheHour),
      };
    },
  });
