import { BOB } from "src/races/BOB";
import type { Process } from "src/races/types/Process";
import type { MemoryTransaction } from "src/store/MemoryTransaction";

type Options = { tx: MemoryTransaction | "none" };

/** `notify.code`, `notify.letter` or `notify.chat`, with the data that belongs to this id. */
export const toHandle = ({ world }: Pick<Process, "world">, id: string) => {
  const { chat, letter, code } = world.notify.app;

  if (id.startsWith("c")) {
    return {
      send: (options: Options) => code({ to: BOB, id }, options),
      seen: () => code.seen({ to: BOB, id }),
      cancel: () => code.cancel({ to: BOB, id }),
      explain: () => code.explain({ to: BOB, id }),
    };
  }

  if (id.startsWith("l")) {
    return {
      send: (options: Options) => letter({ to: BOB, id }, options),
      seen: () => letter.seen({ to: BOB, id }),
      cancel: () => letter.cancel({ to: BOB, id }),
      explain: () => letter.explain({ to: BOB, id }),
    };
  }

  return {
    send: (options: Options) => chat({ to: BOB, id, room: "a" }, options),
    seen: () => chat.seen({ to: BOB, id }),
    cancel: () => chat.cancel({ to: BOB, id }),
    explain: () => chat.explain({ to: BOB, id }),
  };
};
