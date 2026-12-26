import type { Outgoing } from "@priemskiyyy/pong";
import { REFUSED } from "src/sending/REFUSED";
import { toPush } from "src/sending/toPush";
import type { OnePush } from "src/types/internal/OnePush";
import type { PushAnswer } from "src/types/internal/PushAnswer";
import type { PushAddress } from "src/types/PushAddress";
import type { PushWords } from "src/types/PushWords";

const toReason = (cause: unknown) => {
  if (cause instanceof Error) {
    return cause;
  }

  return new Error("The data of a push cannot be made", { cause });
};

/** A push, or what there is to say about it before anything leaves. One that cannot be made never holds up the others. */
export const preparePush = <Message extends Outgoing<PushAddress, PushWords>>(
  message: Message,
  toData: (message: Message) => { [name: string]: unknown } | null,
): OnePush | PushAnswer => {
  try {
    const data = toData(message);

    if (data === null) {
      return REFUSED;
    }

    return toPush(message, data) ?? REFUSED;
  } catch (error) {
    return { status: "busy", because: toReason(error) };
  }
};
