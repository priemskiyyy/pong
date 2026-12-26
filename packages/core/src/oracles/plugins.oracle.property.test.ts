import { differs, oracleProperty, pass } from "@tanstack/oracles";
import type { Observation } from "@tanstack/oracles";
import { driveHistory } from "src/oracles/app/driveHistory";
import { changeFirst } from "src/oracles/histories/changeFirst";
import { createHistories } from "src/oracles/histories/createHistories";
import { resolveHistory } from "src/oracles/histories/resolveHistory";
import { findThrow } from "src/oracles/models/findThrow";
import { listReached } from "src/oracles/models/listReached";
import { readPast } from "src/oracles/models/readPast";
import { ProviderRequest } from "src/oracles/types/ProviderRequest";
import type { Variant } from "src/oracles/types/Variant";
import { z } from "zod";

const Seen = z.object({ checkpoint: z.string(), value: z.unknown() });

const VARIANTS: Exclude<Variant, "plain">[] = ["reversed", "by hand"];

/** What one of the three apps let everybody see. */
const listSeen = (trace: Iterable<Observation>, variant: Variant) =>
  [...trace].flatMap(({ checkpoint, value }) => {
    if (checkpoint !== variant) {
      return [];
    }

    return [Seen.parse(value)];
  });

/*
 * It makes no difference in which order the plugins stand, or who wrote them.
 *
 *   plugins: [preferences(), consent(...), quietHours(...)]
 *   plugins: [quietHours(...), consent(...), preferences()]   // -> the same requests, the same outcomes
 *   plugin({ name: "quietHours", before: ... }), by a user    // -> the same again
 *
 * For every history: whatever the providers and the app get to see is the same three times.
 *
 * How the oracle knows: it lives through the same history again with the other list.
 * What is right is not its question. That is what the other oracles are for.
 *
 * Not here: a plugin that throws or that takes too long (tests).
 */
const LAWS = {
  reversed: "the order of plugins changes nothing (law 18)",
  "by hand": "a plugin of a user can do what a built-in one does (law 19)",
};

oracleProperty({
  id: "pong/plugins",
  law: {
    statement:
      "For every history, the same app with its plugins in another order, or with quiet hours that a user wrote, sends the same requests at the same time and ends with the same outcomes.",
    authority: "docs/project/how-it-works.md, laws 18 and 19",
    limits: "Five plugins that neither throw nor take long.",
  },
  owns: [
    "src/engine/delivering/askPerson.ts",
    "src/engine/delivering/askPlugins.ts",
  ],
  histories: createHistories(20261228),
  timeout: 30_000,
  resolve: resolveHistory,
  reached: (events, trace) =>
    listReached(readPast(events, listSeen(trace, "plain"))),
  model: (_, trace) => listSeen(trace, "plain"),
  driver: async (events, observe) => {
    const all: Variant[] = ["plain", ...VARIANTS];

    for (const variant of all) {
      await driveHistory(
        events,
        (checkpoint, value) => observe(variant, { checkpoint, value }),
        variant,
      );
    }
  },
  check: (_, trace, plain) => {
    const threw = findThrow(plain);

    if (threw !== undefined) {
      return threw;
    }

    for (const variant of VARIANTS) {
      const verdict = differs(
        variant,
        LAWS[variant],
        listSeen(trace, variant),
        plain,
      );

      if (verdict !== undefined) {
        return verdict;
      }
    }

    return pass;
  },
  calibrations: [
    {
      name: "one outcome less",
      law: LAWS.reversed,
      corrupt: (trace) => changeFirst(trace, "reversed", Seen, () => []),
    },
    {
      name: "one request later",
      law: LAWS["by hand"],
      history: { constructed: "a message at night in Tokyo" },
      corrupt: (trace) =>
        changeFirst(trace, "by hand", Seen, ({ checkpoint, value }) => {
          if (checkpoint !== "request") {
            return null;
          }

          const request = ProviderRequest.parse(value);

          return [
            { checkpoint, value: { ...request, time: request.time + 1 } },
          ];
        }),
    },
  ],
});
