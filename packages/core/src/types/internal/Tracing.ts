import type { TracedReply } from "src/types/internal/TracedReply";
import type { TracedRequest } from "src/types/internal/TracedRequest";

/** Follows a message from the code that sends it to the provider, which can be days and servers apart. Whatever it does or breaks, every request goes out exactly once. */
export type Tracing = {
  /** Where the code is that sends right now, as a W3C `traceparent`. It is stored with the message. */
  read: () => string | null;
  /** Called for every request, just before it leaves. `send` lets it go, and says what came of each delivery, in their order. */
  follow: (
    request: TracedRequest,
    send: () => Promise<TracedReply[]>,
  ) => unknown;
};
