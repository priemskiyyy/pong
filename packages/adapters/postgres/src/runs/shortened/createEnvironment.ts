const PATIENCE = 400;
const BOARDING = 50;
const SKEW = 100;

/** Stands in for the one of the core in the crash run: the same rules, but nobody waits half a minute for anything. The clocks of two servers never agree. */
export const createEnvironment = () => {
  const skew = (Math.random() * 2 - 1) * SKEW;

  return {
    now: () => Date.now() + skew,
    ids: { create: () => crypto.randomUUID() },
    patience: PATIENCE,
    boarding: BOARDING,
  };
};
