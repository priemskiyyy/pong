import { differs, oracleProperty, pass, violation } from "@tanstack/oracles";
import { driveHistory } from "src/oracles/app/driveHistory";
import { changeOutcomes } from "src/oracles/histories/changeOutcomes";
import { createHistories } from "src/oracles/histories/createHistories";
import { resolveHistory } from "src/oracles/histories/resolveHistory";
import { findThrow } from "src/oracles/models/findThrow";
import { listEnds } from "src/oracles/models/listEnds";
import { listReached } from "src/oracles/models/listReached";
import { readPast } from "src/oracles/models/readPast";

/*
 * Nothing gets lost, and nothing ends without a reason of its own.
 *
 *   a1 and a2 in one group, a2 is deleted           // -> a1 "submitted", a2 "dropped: gone"
 *   the provider says yes, and a bounce comes later // -> "failed: address-gone"
 *   the bounce comes after the app tried again      // -> what became of the second one counts
 *   a deploy with other names                       // -> as if nothing happened
 *
 * Three weeks after the last event, for every message on every channel:
 *   - `explain()` knows it, and it has ended;
 *   - it says "submitted" exactly if the provider said yes to the last request about it;
 *   - if no request took it, something in its own history is the reason. What happened
 *     to another message of the same group never is.
 *
 * How the oracle knows: it lists everything that was so while time passed since the message
 * was sent, and what the provider answered. If there is no reason, it had to be sent.
 *
 * Not here: a worker that dies (the model of tear). If there were several reasons, any of them is right.
 */
const LAWS = {
  known: "every message is known (law 11)",
  reason: "it ends for a reason of its own (laws 3, 12 and 14)",
};

oracleProperty({
  id: "pong/ends",
  law: {
    statement:
      "For every message on every channel, the last outcome is what the provider said about the last request, or something that was so for this very message while it waited. Without such a reason, it was sent.",
    authority: "docs/project/how-it-works.md, laws 3, 11, 12 and 14",
    limits:
      "One worker that never dies. When several reasons were there, the oracle takes any of them.",
  },
  owns: [
    "src/engine/delivering/getRetry.ts",
    "src/engine/delivering/isStillTrue.ts",
    "src/engine/delivering/judgeMessage.ts",
    "src/engine/delivering/judgeMessages.ts",
    "src/engine/delivering/judgeTiming.ts",
    "src/engine/hasFailed.ts",
    "src/engine/person/stopMessages.ts",
    "src/engine/person/withdraw.ts",
    "src/engine/sending/move.ts",
    "src/engine/sending/resend.ts",
    "src/engine/sending/sendToPerson.ts",
    "src/engine/sending/spread.ts",
    "src/engine/settling/applyVerdicts.ts",
    "src/engine/settling/confirm.ts",
    "src/engine/settling/finish.ts",
    "src/engine/settling/isNewestTry.ts",
    "src/engine/settling/isRemembered.ts",
    "src/engine/settling/recordOutcomes.ts",
    "src/engine/settling/settle.ts",
    "src/engine/settling/tellFollowers.ts",
    "src/engine/settling/writeChange.ts",
  ],
  histories: createHistories(20261226),
  timeout: 30_000,
  resolve: resolveHistory,
  reached: (events, trace) => listReached(readPast(events, trace)),
  model: (events, trace) => {
    const past = readPast(events, trace);

    return { ends: listEnds(past), outcomes: past.log.outcomes };
  },
  driver: (events, observe) => driveHistory(events, observe),
  check: (_, trace, { ends, outcomes }) => {
    const threw = findThrow(trace);

    if (threw !== undefined) {
      return threw;
    }

    const verdict = differs(
      "explain",
      LAWS.known,
      outcomes.length,
      ends.length,
    );

    if (verdict !== undefined) {
      return verdict;
    }

    for (const { life, channel, may } of ends) {
      const { notification, person, id } = life.letter;

      const outcome = outcomes.find(
        (one) =>
          one.notification === notification &&
          one.person === person &&
          one.id === id &&
          one.life === life.number &&
          one.channel === channel,
      )?.outcome;

      if (outcome === undefined || !may.includes(outcome)) {
        return violation(
          `${notification} ${id} for ${person} on ${channel}`,
          `ended with ${outcome}`,
          LAWS.reason,
          { actual: outcome, expected: may },
        );
      }
    }

    return pass;
  },
  calibrations: [
    {
      name: "the whole group is dropped with the deleted one",
      law: LAWS.reason,
      history: {
        constructed: "the last one of a group is deleted before it leaves",
      },
      corrupt: (trace) =>
        changeOutcomes(trace, (one) => {
          if (one.id !== "a2" || one.outcome !== "submitted") {
            return null;
          }

          return [{ ...one, outcome: "dropped: gone" }];
        }),
    },
    {
      name: "one that nobody knows is called submitted",
      law: LAWS.reason,
      history: { constructed: "a provider that forgets does not answer" },
      corrupt: (trace) =>
        changeOutcomes(trace, (one) => {
          if (one.outcome !== "indeterminate: crashed") {
            return null;
          }

          return [{ ...one, outcome: "submitted" }];
        }),
    },
    {
      name: "a message that nobody remembers",
      law: LAWS.known,
      corrupt: (trace) => changeOutcomes(trace, () => []),
    },
  ],
});
