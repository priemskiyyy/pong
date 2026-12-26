import { createModel } from "src/races/createModel";

/*
 * Nothing goes wrong when things happen at the same time.
 *
 * One web server and two workers share a database. Before every single statement, tear decides
 * who comes next. A worker can die in the middle of anything, or answer when somebody else has
 * taken over already. The app can keep a transaction open for as long as it wants. A provider
 * can take a request and say so late, never, or first through its webhook.
 *
 * After every step the laws have to hold for what everybody could see: what the providers got,
 * what the calls answered, and what `explain()` says. At the end, everything has to have ended.
 *
 * The rule for "cancel" while something is on its way: it may still arrive, but then Pong says
 * so, and never "dropped".
 *
 * Not here: Postgres. Its locks are tested with real processes (crash.run.ts).
 */
export default createModel("delivery", {
  sent: { ids: ["a1", "a2", "a3", "c1"], often: 20 },
  naps: 30,
});
