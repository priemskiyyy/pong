import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { ExplainByName } from "src/types/internal/ExplainByName";
import type { OpenStore } from "src/types/internal/OpenStore";

/** Any app that `serve()` returned, to put it into a test world. */
export type AnyServed = {
  "~pong": {
    type: "served";
    types?:
      | {
          features: unknown;
          channels: unknown;
          recipients: unknown;
          transaction: unknown;
          unlocked: unknown;
        }
      | undefined;
    implementation: AppImplementation;
    /** How far back its store remembers. */
    history: OpenStore["history"];
    explain: ExplainByName;
  };
  notify: object;
  unsubscribe: (token: string) => Promise<unknown>;
  person: (who: never) => unknown;
  respond: (request: Request, options: { as: never }) => Promise<Response>;
};
