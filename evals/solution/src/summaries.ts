import type { served } from "src/server";

type Notify = (typeof served)["notify"];
type Summary = { to: { id: string }; day: string };

export const planSummary = (notify: Notify, { to, day }: Summary) =>
  notify.summaries.morning(
    { to, day },
    { tx: "none", at: { on: day, time: "09:00" } },
  );

export const skipSummary = (notify: Notify, { to, day }: Summary) =>
  notify.summaries.morning.cancel({ to, day });
