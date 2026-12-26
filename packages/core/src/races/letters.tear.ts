import { createModel } from "src/races/createModel";

/*
 * The same as delivery.tear.ts, for a channel that takes many letters in one request.
 *
 * Its provider knows one key for all of them. So one letter that is cancelled, forgotten,
 * refused or late never changes a request that somebody has to repeat.
 */
export default createModel("letters", {
  sent: { ids: ["l1", "l2", "l3"], often: 100 },
  naps: 60,
});
