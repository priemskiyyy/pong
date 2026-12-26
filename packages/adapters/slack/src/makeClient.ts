import { isRecord } from "src/isRecord";
import { SETTINGS } from "src/SETTINGS";
import type { SlackClient } from "src/types/internal/SlackClient";
import type { SlackOptions } from "src/types/SlackOptions";

type Made =
  | { status: "ready"; client: SlackClient }
  | { status: "useless"; because: Error };

/** What a header can have. A line break at the end is no problem, it is taken off on the way. */
const TOKEN = /^\s*[\x21-\x7e]+\s*$/;

/** The SDK keeps them in private fields. A client that is not of the SDK has none, and may do what it wants. */
const readSettings = (client: unknown) => {
  const { token, retryConfig, rejectRateLimitedCalls } = isRecord(client)
    ? client
    : {};

  return {
    isReadable: typeof token !== "string" || TOKEN.test(token),
    retries: isRecord(retryConfig) ? retryConfig.retries : 0,
    waits: rejectRateLimitedCalls === false,
  };
};

const useless = (problem: string): Made => ({
  status: "useless",
  because: new Error(problem),
});

/** Without a client nothing leaves, so the messages can wait. What the app threw is left out, because it can hold the token. */
export const makeClient = (create: SlackOptions["client"]): Made => {
  try {
    const client = create(SETTINGS);
    const { isReadable, retries, waits } = readSettings(client);

    if (!isReadable) {
      // The SDK would print it.
      return useless("The token of Slack has characters that make no sense");
    }

    if (retries !== 0 || waits) {
      return useless(
        "The WebClient of Slack repeats a request that failed, so a message could arrive several times. Hand the settings on: client: (settings) => new WebClient(token, settings)",
      );
    }

    return { status: "ready", client };
  } catch {
    return useless("The client of Slack cannot be made. Is its token right?");
  }
};
