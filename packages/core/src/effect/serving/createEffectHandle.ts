import type { Cause } from "effect";
import { Effect } from "effect";
import type { Call } from "src/effect/types/internal/Call";
import { createHandle } from "src/engine/serving/createHandle";
import { createSwitches } from "src/engine/serving/createSwitches";
import { readList } from "src/engine/values/readList";
import type { At } from "src/types/At";
import type { Values } from "src/types/internal/Values";
import type { Kind } from "src/types/Kind";

type Audience = (after: unknown) => Effect.Effect<unknown[], unknown>;

/** `notify.chat.newMessage`, with everything that hangs on it. A send always asks for no transaction, because it is in the one of its caller already. */
export const createEffectHandle = (
  call: Call<never>,
  { name, kind }: { name: string; kind: Kind },
) => {
  const ask = <Value>(
    word: string,
    use: (handle: ReturnType<typeof createHandle>) => Promise<Value>,
  ) =>
    call((engine) => use(createHandle(engine, name))).pipe(
      Effect.withSpan(`notify.${name}${word}`),
    );

  const notify = (
    message: Values,
    options: { at?: At; only?: string[] } = {},
  ) => ask("", (handle) => handle(message, { ...options, tx: "none" }));

  const handle = Object.assign(notify, {
    seen: (which: Values) => ask(".seen", (handle) => handle.seen(which)),
    cancel: (which: Values) => ask(".cancel", (handle) => handle.cancel(which)),
    explain: (which: Values) =>
      ask(".explain", (handle) => handle.explain(which)),
    plan: (message: Values, options: { at?: At; only?: string[] } = {}) =>
      ask(".plan", (handle) => handle.plan(message, options)),
  });

  if (kind === "urgent") {
    return handle;
  }

  /** What `audience` fails with, whoever called gets to see as it was. */
  const broadcast = (
    message: Values,
    { audience, ...options }: { audience: Audience; max: number; at?: At },
  ) =>
    Effect.suspend(() => {
      const causes: Cause.Cause<unknown>[] = [];

      const read = (after: unknown) =>
        audience(after).pipe(
          Effect.tapCause((cause) => Effect.sync(() => causes.push(cause))),
        );

      return call((engine) =>
        createSwitches(engine, name).broadcast(message, {
          ...options,
          audience: (after) =>
            readList(engine.app.settle, "audience", read(after)),
        }),
      ).pipe(
        Effect.catchCause((cause) => {
          const [first] = causes;

          return Effect.failCause(first ?? cause);
        }),
      );
    }).pipe(Effect.withSpan(`notify.${name}.broadcast`));

  return Object.assign(handle, {
    broadcast,
    prefer: (preference: { to: unknown; channels: Values }) =>
      call((engine) => createSwitches(engine, name).prefer(preference)).pipe(
        Effect.withSpan(`notify.${name}.prefer`),
      ),
  });
};
