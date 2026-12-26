import { Console } from "node:console";

/** Keeps the output for the answer of Pong. Whatever the app prints from now on goes to where errors go, so that a program can read the answer. */
export const takeOutput = () => {
  const { stdout, stderr } = process;
  const write = stdout.write.bind(stdout);

  // Whoever writes hears of it too. Without this, Node ends the process.
  stdout.on("error", () => null);

  stdout.write = stderr.write.bind(stderr);
  // The one of Bun prints without asking the stream.
  globalThis.console = new Console(stderr, stderr);

  return write;
};
