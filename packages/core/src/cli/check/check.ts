import { describeChecked } from "src/cli/check/describeChecked";
import { getStatus } from "src/cli/check/getStatus";
import { LOCK } from "src/cli/check/LOCK";
import { readFile } from "src/cli/check/readFile";
import type { CheckStatus } from "src/cli/types/CheckStatus";
import type { End } from "src/cli/types/End";
import type { Io } from "src/cli/types/Io";
import type { Request } from "src/cli/types/Request";
import { checkExamples } from "src/lock/checkExamples";
import type { Preview } from "src/types/Preview";

const ENDS = {
  current: 0,
  written: 0,
  old: 1,
  broken: 1,
} satisfies { [Status in CheckStatus]: End };

/** `pong check`: would the next deploy lose what waits? */
export const check = async (
  preview: Preview,
  request: Request,
  io: Io,
): Promise<End> => {
  const { served, showcase } = preview["~pong"];
  const before = await readFile(io, LOCK);

  const { lock, ...checked } = await checkExamples(
    served["~pong"].implementation,
    showcase.examples,
    before,
  );

  const status = getStatus(checked, request);

  if (status === "written") {
    await io.write(LOCK, `${JSON.stringify(lock, null, 2)}\n`);
  }

  if (request.json) {
    await io.out(JSON.stringify({ status, ...checked }, null, 2));
  } else {
    await io.out(
      describeChecked(checked, { status, isFirst: before === null }),
    );
  }

  return ENDS[status];
};
