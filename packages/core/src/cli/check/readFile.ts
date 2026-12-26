import type { Io } from "src/cli/types/Io";
import { refuse } from "src/engine/setup/refuse";
import { describeError } from "src/engine/values/describeError";

/** The lock file, or `null` if there is none yet. */
export const readFile = async (io: Io, file: string): Promise<unknown> => {
  const text = await io.read(file);

  if (text === null) {
    return null;
  }

  try {
    // Some editors write a mark before the first character.
    const parsed: unknown = JSON.parse(text.replace(/^\uFEFF/, ""));

    return parsed;
  } catch (error) {
    return refuse(
      `${file} is no JSON: ${describeError(error)}. Did git leave a conflict in it?`,
    );
  }
};
