import { createRespond } from "src/engine/answering/createRespond";
import { createPerson } from "src/engine/person/createPerson";
import { explain } from "src/engine/person/explain";
import { unsubscribe } from "src/engine/person/unsubscribe";
import { createNotify } from "src/engine/serving/createNotify";
import type { AnyServed } from "src/types/internal/AnyServed";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { Engine } from "src/types/internal/Engine";
import type { Served } from "src/types/Served";
import type { Worker } from "src/types/Worker";

type OpenServed = AnyServed & { worker: Worker };

/** What `serve()` returns. Which notifications and people these are, only the types know. */
export function createServed<
  Features,
  Channels,
  Recipients,
  Transaction,
  PluginName extends string,
  Unlocked,
>(
  engine: Engine,
  app: AppImplementation,
  worker: Worker,
): Served<Features, Channels, Recipients, Transaction, PluginName, Unlocked>;

export function createServed(
  engine: Engine,
  app: AppImplementation,
  worker: Worker,
): OpenServed {
  return {
    "~pong": {
      type: "served",
      implementation: app,
      history: engine.store.history,
      explain: (name, which) => explain(engine, name, which),
    },
    notify: createNotify(engine),
    worker,
    unsubscribe: (token: string) => unsubscribe(engine, token),
    person: createPerson(engine),
    respond: createRespond(engine),
  };
}
