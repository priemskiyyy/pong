import { COMMANDS } from "src/cli/COMMANDS";
import { loadPreview } from "src/cli/loadPreview";
import { readRequest } from "src/cli/readRequest";
import type { End } from "src/cli/types/End";
import type { Io } from "src/cli/types/Io";
import { USAGE } from "src/cli/USAGE";
import { describeError } from "src/engine/values/describeError";

/** Runs what somebody typed. */
export const runCli = async (given: string[], io: Io): Promise<End> => {
  const [name, ...rest] = given;

  if (given.includes("--help")) {
    await io.out(USAGE);

    return 0;
  }

  if (name === undefined) {
    await io.err(USAGE);

    return 2;
  }

  const command = COMMANDS.get(name);

  if (command === undefined) {
    await io.err(`There is no command "${name}"\n\n${USAGE}`);

    return 2;
  }

  try {
    const request = readRequest(name, command, rest);
    const preview = await loadPreview(io, request.app);

    return await command.run(preview, request, io);
  } catch (error) {
    await io.err(describeError(error));

    return 2;
  }
};
