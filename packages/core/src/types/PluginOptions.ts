import type { Decision } from "src/types/Decision";
import type { Moment } from "src/types/Moment";
import type { PongEvent } from "src/types/PongEvent";

/**
 * A plugin of your own. `before` decides, `after` watches, and `name` is what `dropped` says.
 *
 * @example
 * ```ts
 * const options: PluginOptions<"log"> = { name: "log", after: (event) => console.log(event) };
 * ```
 */
export type PluginOptions<Name extends string, People = unknown> = {
  name: Name;
  before?: (moment: Moment<People>) => Decision | Promise<Decision>;
  after?: (event: PongEvent<People>) => unknown;
};
