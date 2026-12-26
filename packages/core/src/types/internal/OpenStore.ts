import type { Store } from "src/types/Store";

/** A store of which nobody knows any more what its transaction looks like. */
export type OpenStore = Store<unknown>["~pong"];
