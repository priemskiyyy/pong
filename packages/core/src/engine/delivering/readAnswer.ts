import { isRecord } from "src/engine/values/isRecord";
import { toMilliseconds } from "src/engine/values/toMilliseconds";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";
import type { Reply } from "src/types/internal/Reply";

/** The provider took nothing, and a time that nobody can read does not change that. */
const readAfter = (after: unknown, report: (error: unknown) => void) => {
  if (after === undefined) {
    return null;
  }

  try {
    return toMilliseconds(after);
  } catch (error) {
    report(error);

    return null;
  }
};

type Asked = { channel: string } & Pick<ChannelImplementation, "confirms">;

const readKnown = (
  { channel, confirms }: Asked,
  { status, id, reason, after, because }: Record<string, unknown>,
  report: (error: unknown) => void,
): Reply | null => {
  const isNameless =
    status === "submitted" && id === undefined && confirms !== "never";

  if (isNameless) {
    report(
      new TypeError(
        `send of the channel "${channel}" answered without an id, so nobody can find out later what became of it`,
      ),
    );
  }

  if (status === "submitted" && (id === undefined || typeof id === "string")) {
    return { status, id: id ?? null };
  }

  if (
    status === "rejected" &&
    (reason === "refused" || reason === "address-gone" || reason === "unwanted")
  ) {
    return { status, reason };
  }

  if (status !== "busy") {
    return null;
  }

  if (because !== undefined) {
    report(because);
  }

  return { status, after: readAfter(after, report) };
};

/** What `send` of a channel answered. Something else is no answer: then nobody knows if it was sent. */
export const readAnswer = (
  asked: Asked,
  answer: unknown,
  report: (error: unknown) => void,
): Reply => {
  const reply = isRecord(answer) ? readKnown(asked, answer, report) : null;

  if (reply === null) {
    throw new TypeError(
      `send of the channel "${asked.channel}" has to answer { status: "submitted" }, { status: "rejected", reason } or { status: "busy" }`,
    );
  }

  return reply;
};
