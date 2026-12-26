import { existsSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadModule } from "src/cli/loadModule";
import { print } from "src/cli/print";
import type { Io } from "src/cli/types/Io";
import type { Write } from "src/cli/types/Write";

/** The computer that this process runs on. An answer is written with `write`. */
export const createIo = ({
  folder,
  write,
}: {
  folder: string;
  write: Write;
}): Io => {
  const find = (file: string) => path.resolve(folder, file);

  return {
    out: (text) => print(write, text),
    err: (text) => print(process.stderr.write.bind(process.stderr), text),
    exists: (file) => existsSync(find(file)),
    read: async (file) => {
      if (!existsSync(find(file))) {
        return null;
      }

      return readFile(find(file), "utf8");
    },
    // A second file that takes the place of the first, so that nobody ever reads half of it.
    write: async (file, text) => {
      const next = find(`${file}.next`);

      await writeFile(next, text);
      await rename(next, find(file));
    },
    load: (file) => loadModule(folder, find(file)),
  };
};
