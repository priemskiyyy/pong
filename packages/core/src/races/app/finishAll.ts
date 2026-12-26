import { tell } from "src/races/app/tell";
import type { Town } from "src/races/app/Town";

/** Nobody dies any more, and nobody is in anybody's way. After three weeks, everything has to have ended. */
export const finishAll = async (town: Town) => {
  const { provider, transaction, jobs, workers, quiet } = town;

  town.isInTrouble = false;
  workers.one.nap.end();
  workers.two.nap.end();
  provider.rest();
  await transaction.close(
    { isCommit: false, getRound: () => jobs.round },
    async (close) => close(),
  );
  await jobs.finish();
  await quiet.advance("1d");

  const untold = provider.requests.flatMap((request) =>
    request.told.flatMap((told) => {
      if (told.isKnown) {
        return [];
      }

      return [{ request, told }];
    }),
  );

  for (const { request, told } of untold) {
    await tell(town, { world: quiet }, request, told);
  }

  await quiet.advance("20d");
  town.isOver = true;
};
