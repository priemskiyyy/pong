const LONG = 4000;

/** Test frameworks give up after five seconds, and then nobody can close what is still open. */
export const failWhenStuck = async (running: Promise<void>) => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stuck = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new Error(
          `After ${LONG / 1000} seconds, a transaction still waits for another one that waits for it`,
        ),
      );
    }, LONG);
  });

  try {
    await Promise.race([running, stuck]);
  } finally {
    clearTimeout(timer);
  }
};
