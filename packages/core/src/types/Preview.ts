import type { AnyServed } from "src/types/internal/AnyServed";
import type { Showcase } from "src/types/internal/Showcase";
import type { Worker } from "src/types/Worker";

/**
 * Your examples, ready to look at. Made with `createPreview()`.
 *
 * @example
 * ```ts
 * const show = async (preview: Preview) => preview.start({ port: 5000 });
 * ```
 */
export type Preview = {
  "~pong": {
    type: "preview";
    served: AnyServed;
    showcase: Showcase;
  };
  /** Opens the page, on this computer only. The port is 4401 if you name none. */
  start: (options?: { port?: number }) => ReturnType<Worker["start"]>;
};
