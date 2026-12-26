import { describeError } from "src/engine/values/describeError";

const describe = (error: unknown) => {
  if (error instanceof Error && error.stack !== undefined) {
    return error.stack;
  }

  return describeError(error);
};

/** What went wrong in the file of an app, and what helps if Node cannot read it by itself. */
export const adviseLoading = (
  error: unknown,
  { canReadAll }: { canReadAll: boolean },
) => {
  if (canReadAll) {
    return `It threw:\n\n${describe(error)}`;
  }

  return `Node alone reads only simple TypeScript. Install tsx, and pong uses it: pnpm add -D tsx\n\n${describe(error)}`;
};
