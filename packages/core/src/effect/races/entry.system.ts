import { effect, effectHost } from "@anomaly/tear/host/effect";
import { assert, choice, g, generated, test } from "@anomaly/tear/mbt";
import { Context, Effect, Layer } from "effect";
import { createOffice } from "src/effect/races/createOffice";
import { IDS } from "src/effect/races/IDS";
import { LAWS } from "src/effect/races/laws/LAWS";
import type { Action } from "src/effect/races/types/Action";
import type { Snapshot } from "src/effect/races/types/Snapshot";
import type { Thing } from "src/effect/races/types/Thing";

const STEPS = 12;
const HOUR = 3_600_000;

class Office extends Context.Service<
  Office,
  {
    act: (action: Action) => Effect.Effect<void>;
    observe: Effect.Effect<Snapshot, unknown>;
  }
>()("races/Office") {}

/** tear finds out by the name of the field who does it. */
type Step = { office: Action };

const cut = g.oneOf(g.constant(null), g.int(0, 40));

const thing = g.frequency<Thing>(
  [
    6,
    g.object({
      type: "order",
      id: g.element(IDS),
      ending: g.element(["commit", "commit", "roll back"]),
      isForgotten: g.element([false, false, true]),
      cut,
    }),
  ],
  [3, g.object({ type: "work", cut })],
  [1, g.object({ type: "open" })],
  [1, g.object({ type: "close" })],
  [
    4,
    g.object({
      type: "answer",
      answer: g.element(["submitted", "submitted", "busy", "lost"]),
    }),
  ],
);

const round = g.object({
  type: "round",
  things: g.array(thing, { minLen: 1, maxLen: 4 }),
});

/*
 * The Effect entry, with the real scheduler of Effect in the hands of tear.
 *
 * Transactions, sends, a cron and a worker are fibers of one process, and before every statement
 * tear decides which of them goes on. Any of them can be interrupted anywhere. An app can forget to
 * wait for its send, and commit in the middle of it.
 *
 * Not here: Postgres, and what a connection does when somebody interrupts a statement. Those are in
 * the tests of pong-postgres, on a real server.
 */
export default test({
  id: "effect",
  maxSteps: STEPS,
  allowPending: true,
  horizonMs: 0,
  hosts: {
    office: effectHost({
      name: "office",
      runtime: effect({ patchBuiltins: true, maxOpsBeforeYield: 2048 }),
      layer: ({ runtime }) =>
        Layer.effect(Office, createOffice).pipe(Layer.provideMerge(runtime)),
      act: (action: Action) => Office.use(({ act }) => act(action)),
      observe: () => Office.use(({ observe }) => observe),
    }),
  },
  choices: ({ snapshots, step }) => {
    if (snapshots.office.isOver) {
      return [];
    }

    if (step >= STEPS - 1) {
      return [choice<Step>({ office: { type: "rest" } })];
    }

    return [
      generated<Step>("round", g.object({ office: round }), 8),
      choice<Step>({ office: { type: "pass", milliseconds: 1_000 } }),
      choice<Step>({ office: { type: "pass", milliseconds: 40_000 } }),
      choice<Step>({ office: { type: "rest" } }),
    ];
  },
  act: ({ hosts, env }, { office }) => {
    if (office.type === "pass") {
      env.advance(office.milliseconds);

      return;
    }

    hosts.office.send(office);

    if (office.type === "rest") {
      env.advance(HOUR);
    }
  },
  check: ({ snapshots }) => {
    for (const [name, find] of LAWS) {
      const wrong = find(snapshots.office);

      assert(
        wrong.length === 0,
        name,
        `${wrong.join(". ")}. ${JSON.stringify(snapshots.office)}`,
      );
    }
  },
});
