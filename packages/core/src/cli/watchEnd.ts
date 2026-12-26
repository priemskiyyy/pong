/** A pipeline goes on if a process ends with 0. Until there is an answer, this one ends with 2, whoever ends it. */
export const watchEnd = (command: string) => {
  let isDone = false;

  process.on("exit", () => {
    if (isDone) {
      return;
    }

    process.stderr.write(`The app ended before pong ${command} was done\n`);
    process.exitCode = 2;
  });

  return () => {
    isDone = true;
  };
};
