import { PongError } from "@priemskiyyy/pong";
import { SqlError } from "effect/sql";

/** What the client says about its database, in the words of Pong. `cause` is what it said. */
export const toStoreFailure = (error: unknown) => {
  if (!SqlError.isSqlError(error)) {
    return error;
  }

  return new PongError({
    code: "STORE_UNAVAILABLE",
    message: `The database did not do what Pong asked for: ${error.message}`,
    cause: error,
  });
};
