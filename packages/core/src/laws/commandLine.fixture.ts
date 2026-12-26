import { runCli } from "src/cli/runCli";
import type { Io } from "src/cli/types/Io";

/** A computer with these files, where a command can run. */
export const createComputer = (modules: { [file: string]: () => object }) => {
  const files = new Map<string, string>();
  const said = { out: "", err: "" };

  const io: Io = {
    out: async (text) => {
      said.out += `${text}\n`;
    },
    err: async (text) => {
      said.err += `${text}\n`;
    },
    exists: (file) => modules[file] !== undefined,
    read: async (file) => files.get(file) ?? null,
    write: async (file, text) => {
      files.set(file, text);
    },
    load: async (file) => {
      const load = modules[file];

      if (load === undefined) {
        throw new Error(`Cannot find ${file}`);
      }

      return load();
    },
  };

  /** What it printed since the last command, and the code it ended with. */
  const run = async (command: string) => {
    said.out = "";
    said.err = "";

    const end = await runCli(command.split(" ").filter(Boolean), io);

    return { ...said, end };
  };

  return { run, files };
};
