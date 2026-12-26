/** Gives up after a while, and aborts the signal. Then nobody knows what became of it. */
export const withPatience = async <Value>(
  patience: number,
  run: (signal: AbortSignal) => Value | Promise<Value>,
): Promise<Value> => {
  const controller = new AbortController();

  const tooLate = new Promise<never>((_resolve, reject) => {
    controller.signal.addEventListener("abort", () =>
      reject(controller.signal.reason),
    );
  });

  const timer = setTimeout(
    () =>
      controller.abort(
        new DOMException(`No answer after ${patience} ms`, "TimeoutError"),
      ),
    patience,
  );

  try {
    return await Promise.race([run(controller.signal), tooLate]);
  } finally {
    clearTimeout(timer);
  }
};
