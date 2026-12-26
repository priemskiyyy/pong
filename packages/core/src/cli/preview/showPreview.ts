import type { End } from "src/cli/types/End";
import type { Io } from "src/cli/types/Io";
import type { Request } from "src/cli/types/Request";
import { listShots } from "src/development/preview/listShots";
import { openVault } from "src/examples/openVault";
import type { Preview } from "src/types/Preview";

/** `pong preview`: a page with every example, or all of it as JSON. */
export const showPreview = async (
  preview: Preview,
  { json, port }: Request,
  io: Io,
): Promise<End> => {
  const { served, showcase } = preview["~pong"];

  if (json) {
    const app = openVault(served["~pong"].implementation);
    const shots = await listShots(app, showcase);

    await io.out(JSON.stringify({ shots }, null, 2));

    if (shots.some(({ status }) => status === "broken")) {
      return 1;
    }

    return 0;
  }

  const started = await preview.start(port === null ? {} : { port });

  if (started.status === "failed") {
    throw started.error;
  }

  return { stop: started.stop };
};
