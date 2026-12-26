import { differs, oracleProperty, pass } from "@tanstack/oracles";
import { driveHistory } from "src/oracles/app/driveHistory";
import { changeRequests } from "src/oracles/histories/changeRequests";
import { createHistories } from "src/oracles/histories/createHistories";
import { resolveHistory } from "src/oracles/histories/resolveHistory";
import { findThrow } from "src/oracles/models/findThrow";
import { listReached } from "src/oracles/models/listReached";
import { listTimes } from "src/oracles/models/listTimes";
import { listWritten } from "src/oracles/models/listWritten";
import { readPast } from "src/oracles/models/readPast";

/*
 * Nothing waits longer than it has to, and a code waits for nobody.
 *
 *   a chat message                                  // -> a push in the same minute
 *   the second one within five minutes              // -> five minutes after the first
 *   at 23:00                                        // -> at 8:00, and not a minute later
 *   forty newsletters, and then a code              // -> the code is the next one
 *   an email that is tried again                    // -> `now` in its words is still the first time
 *
 * For the first request about every message, if no provider was busy and no code of the app threw:
 *   - it left when it was due, at the end of the window of its group, or at the end of the night;
 *   - before a code, nothing less urgent left that was not already on its way.
 *
 * For every request: `now` in its words is the minute in which it left for the first time.
 *
 * How the oracle knows: it reads the minutes from the events and from the setup of the app.
 * The email channel sends ten a minute, so that lines form.
 *
 * Not here: a real clock and a real load (load.run.ts).
 */
const LAWS = {
  late: "on time",
  urgent: "a code goes first (law 15)",
  now: "the words know what time it is",
};

oracleProperty({
  id: "pong/time",
  law: {
    statement:
      "Every message leaves in the minute in which nothing holds it any more, and nothing that is less urgent leaves before a code that is there. What it says about the time is right in that minute.",
    authority: "docs/project/how-it-works.md, law 15",
    limits:
      "Only the first request about a message, and only if nothing was busy or broken before it.",
  },
  owns: [
    "src/engine/delivering/takeDue.ts",
    "src/engine/plugins/waitUntilMorning.ts",
    "src/engine/sending/findPlace.ts",
    "src/engine/sending/getStart.ts",
    "src/engine/settling/tellFollowers.ts",
    "src/engine/time/findNextTime.ts",
    "src/engine/time/getLocalTime.ts",
    "src/engine/working/drain.ts",
    "src/engine/working/findNext.ts",
    "src/engine/working/getNextTime.ts",
  ],
  histories: createHistories(20261227),
  timeout: 30_000,
  resolve: resolveHistory,
  reached: (events, trace) => listReached(readPast(events, trace)),
  model: (events, trace) => {
    const past = readPast(events, trace);

    return { times: listTimes(past), written: listWritten(past) };
  },
  driver: (events, observe) => driveHistory(events, observe),
  check: (_, trace, { times, written }) => {
    const threw = findThrow(trace);

    if (threw !== undefined) {
      return threw;
    }

    for (const { request, latest, ahead } of times) {
      const at = `request ${request.number}`;

      const verdict =
        differs(at, LAWS.urgent, ahead, []) ??
        differs(
          at,
          LAWS.late,
          request.time <= latest,
          true,
          `left in minute ${request.time}, and not in ${latest}`,
        );

      if (verdict !== undefined) {
        return verdict;
      }
    }

    for (const { request, minute } of written) {
      const verdict = differs(
        `request ${request.number}`,
        LAWS.now,
        request.minute,
        minute,
      );

      if (verdict !== undefined) {
        return verdict;
      }
    }

    return pass;
  },
  calibrations: [
    {
      name: "the words of a second try know the time of the second try",
      law: LAWS.now,
      history: {
        constructed: "a provider that remembers does not answer once",
      },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.channel !== "email" || request.answer === "timeout") {
            return null;
          }

          return [{ ...request, minute: request.time }];
        }),
    },
    {
      name: "the morning begins an hour later",
      law: LAWS.late,
      history: { constructed: "a message at night in Tokyo" },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.channel !== "push" || request.time < 100) {
            return null;
          }

          return [{ ...request, time: request.time + 60 }];
        }),
    },
    {
      name: "a newsletter goes before the code",
      law: LAWS.urgent,
      history: { constructed: "news after a yes" },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.channel !== "email") {
            return null;
          }

          return [
            {
              ...request,
              notification: "digest",
              ids: ["d1"],
              number: 0,
            },
            request,
          ];
        }),
    },
  ],
});
