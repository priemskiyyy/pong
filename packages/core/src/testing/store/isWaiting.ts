const PATIENCE = 50;

/** Is this still not done after a moment? */
export const isWaiting = async (running: Promise<unknown>) =>
  Promise.race([
    running.then(() => false),
    new Promise<boolean>((resolve) => {
      setTimeout(() => resolve(true), PATIENCE);
    }),
  ]);
