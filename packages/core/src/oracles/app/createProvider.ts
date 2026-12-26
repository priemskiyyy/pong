import { assertUnreachable } from "src/engine/values/assertUnreachable";
import type { ChannelName } from "src/oracles/types/ChannelName";
import type { ProviderRequest } from "src/oracles/types/ProviderRequest";
import type { ProviderTrouble } from "src/oracles/types/ProviderTrouble";
import { WrittenContent } from "src/oracles/types/WrittenContent";
import type { Answer } from "src/types/Answer";
import type { Outgoing } from "src/types/Outgoing";

/** Everything about a request that the provider itself knows. */
type Asked = Omit<ProviderRequest, "number" | "event" | "time" | "expires"> & {
  expires: Date;
};

const toAnswer = (
  trouble: ProviderTrouble | undefined,
  id: string,
): Answer<"webhook"> => {
  if (trouble === undefined) {
    return { status: "submitted", id };
  }

  if (trouble === "busy") {
    return { status: "busy" };
  }

  if (trouble === "timeout") {
    throw new DOMException("No answer", "TimeoutError");
  }

  if (trouble === "crash") {
    throw new Error("The connection broke");
  }

  if (
    trouble === "refused" ||
    trouble === "address-gone" ||
    trouble === "unwanted"
  ) {
    return { status: "rejected", reason: trouble };
  }

  return assertUnreachable(trouble);
};

/** A provider that writes down what it is asked, and has the troubles that a history gives it, one after the other. */
export const createProvider = (
  channel: ChannelName,
  log: (asked: Asked) => { number: number },
) => {
  const troubles: ProviderTrouble[] = [];

  return {
    troubles,
    send: async ({
      key,
      address,
      content,
      expires,
    }: Outgoing<string, { title: string; text: string }>) => {
      const trouble = troubles.shift();

      const { number } = log({
        ...WrittenContent.parse(JSON.parse(content.title)),
        channel,
        address,
        key,
        expires,
        text: content.text,
        answer: trouble ?? "submitted",
      });

      return toAnswer(trouble, `${number}`);
    },
  };
};
