/** The body of a request, or `null` if whoever asked is gone before all of it was there. */
export const readText = (request: Request) => {
  const { signal } = request;

  const gone = new Promise<null>((resolve) => {
    if (signal.aborted) {
      resolve(null);
    }

    signal.addEventListener("abort", () => resolve(null), { once: true });
  });

  return Promise.race([request.text(), gone]);
};
