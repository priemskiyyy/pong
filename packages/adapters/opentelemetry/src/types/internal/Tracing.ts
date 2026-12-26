import type { Plugin } from "@priemskiyyy/pong";

/** How Pong lets a plugin follow a message. */
export type Tracing = NonNullable<Plugin["~pong"]["implementation"]["tracing"]>;
