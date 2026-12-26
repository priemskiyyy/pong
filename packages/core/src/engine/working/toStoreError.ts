import { PongError } from "src/utils/PongError";

/** A store that knows better what is wrong has said so itself. */
export const toStoreError = (cause: unknown) => {
  if (cause instanceof PongError) {
    return cause;
  }

  return new PongError({
    code: "STORE_UNAVAILABLE",
    message: "The store does not answer",
    cause,
  });
};
