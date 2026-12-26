import { isUnanswered } from "src/engine/asking/isUnanswered";
import { explainBounce } from "src/engine/settling/explainBounce";
import { isUnwanted } from "src/engine/settling/isUnwanted";
import { findLongest } from "src/engine/values/findLongest";
import type { Answered } from "src/types/internal/Answered";
import type { ChannelImplementation } from "src/types/internal/ChannelImplementation";
import type { Doubt } from "src/types/internal/Doubt";
import type { Receipt } from "src/types/internal/Receipt";
import type { Reply } from "src/types/internal/Reply";
import type { Result } from "src/types/internal/Result";

type Heard = { address: string; reply: Reply };
type Confirms = ChannelImplementation["confirms"];
type Before = { confirms: Confirms; doubt: Doubt | null };

/** What is known about one address by now. If somebody else took it, a busy one is not asked again. And a doubt says nothing, so nobody can claim later that it failed everywhere. */
const toReceipt = ({ address, reply }: Heard, { doubt }: Before): Receipt => {
  if (reply.status === "submitted") {
    return { id: reply.id, address, said: null };
  }

  if (reply.status === "doubt") {
    return { id: null, address, said: null };
  }

  if (reply.status === "busy") {
    // The same request may have rung before, and "busy" says nothing about that.
    return { id: null, address, said: doubt === null ? "refused" : null };
  }

  return { id: null, address, said: reply.reason };
};

/** Without an id, there is nothing to ask about. */
const getFirstAsk = (confirms: Confirms, receipts: Receipt[]) => {
  if (typeof confirms !== "object" || !receipts.some(isUnanswered)) {
    return null;
  }

  return confirms.after;
};

const joinResults = (
  { confirms }: Before,
  replies: Reply[],
  receipts: Receipt[],
): Result => {
  if (replies.some(({ status }) => status === "submitted")) {
    return {
      status: "submitted",
      receipts,
      asks: getFirstAsk(confirms, receipts),
    };
  }

  const unknown = replies.find(({ status }) => status === "doubt");

  if (unknown?.status === "doubt") {
    return unknown;
  }

  const pauses = replies.flatMap((reply) => {
    if (reply.status !== "busy") {
      return [];
    }

    return [reply.after];
  });

  if (pauses.length > 0) {
    return { status: "busy", after: findLongest(pauses) };
  }

  return { status: "rejected", reason: explainBounce(receipts) };
};

/** What the replies for each address of a person mean together. It was sent if one of them took it. If nobody did, the same request goes out again only if that is safe for all of them. */
export const joinReplies = (before: Before, heard: Heard[]): Answered => {
  const receipts = heard.map((one) => toReceipt(one, before));

  return {
    result: joinResults(
      before,
      heard.map(({ reply }) => reply),
      receipts,
    ),
    dead: receipts.flatMap(({ address, said }) => {
      if (said !== "address-gone") {
        return [];
      }

      return [address];
    }),
    isUnwanted: isUnwanted(receipts),
  };
};
