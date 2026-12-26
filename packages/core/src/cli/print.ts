import type { Write } from "src/cli/types/Write";

const isClosed = (error: Error) => "code" in error && error.code === "EPIPE";

/** Writes a line, and waits until it is out. Whoever has stopped reading, like `head`, wants no more, and that is no error. */
export const print = (write: Write, text: string) =>
  new Promise<void>((resolve, reject) => {
    write(`${text}\n`, (error) => {
      if (error instanceof Error && !isClosed(error)) {
        reject(error);

        return;
      }

      resolve();
    });
  });
