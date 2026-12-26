import type { At } from "src/types/At";
import type { Definition } from "src/types/internal/Definition";
import type { IdOf } from "src/types/internal/IdOf";
import type { SentData } from "src/types/internal/SentData";

export type Broadcast<Described extends Definition> = {
  /** To everybody that `audience` returns, page by page, and never to more than `max`. It is written down 500 people at a time, each time in a transaction of its own: a `cancel()` stops only what is written down by then, so call it when this is done, or say no in `relevant`. If it fails halfway, run it again: whoever has the message already does not get it twice. */
  broadcast: (
    message: SentData<Described["data"]>,
    options: {
      audience: (
        after: IdOf<Described["read"]> | null,
      ) => Promise<IdOf<Described["read"]>[]>;
      max: number;
      at?: At;
    },
  ) => Promise<{ status: "queued"; people: { count: number } }>;
};
