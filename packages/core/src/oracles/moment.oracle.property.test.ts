import { differs, oracleProperty, pass } from "@tanstack/oracles";
import { driveHistory } from "src/oracles/app/driveHistory";
import { changeRequests } from "src/oracles/histories/changeRequests";
import { createHistories } from "src/oracles/histories/createHistories";
import { resolveHistory } from "src/oracles/histories/resolveHistory";
import { findThrow } from "src/oracles/models/findThrow";
import { listAllowed } from "src/oracles/models/listAllowed";
import { listReached } from "src/oracles/models/listReached";
import { readPast } from "src/oracles/models/readPast";

/*
 * Nothing leaves that should not, judged by the moment in which it leaves.
 *
 *   ann leaves room "a", her email waits            // -> dropped, whatever was true when it was sent
 *   a2 is deleted, a1 and a3 are not                // -> one push about a1 and a3, and it says "2"
 *   push off, on again                              // -> as before
 *   23:00 in Tokyo                                  // -> 8:00 in Tokyo. An email or a code does not wait
 *
 * For every request that a provider gets, and that is not the same one once more:
 *   - it goes to the address that the person has now;
 *   - everybody may see every message in it, and it still exists;
 *   - both switches are on, and news has a yes;
 *   - somebody asked for it, and nobody saw or cancelled it since;
 *   - it is not too early, not too late, and not in the night of the person;
 *   - an SMS goes only if the email certainly did not arrive, or by hand;
 *   - a secret is only in channels that may carry one.
 *
 * How the oracle knows: the driver writes down every request with the event in which it left.
 * For each question, the model looks for the last event before it that said something about it.
 * It never plays the history back, and it imports nothing from the engine.
 *
 * Not here: two things at the same time (the model of tear), clocks that change (a test),
 * the database (crash.run.ts).
 */
const LAWS = {
  address: "the address of today",
  seen: "only what they may see (law 2)",
  wanted: "off means off, and news needs a yes (laws 5 and 20)",
  asked: "what was read or cancelled stays here (law 21)",
  due: "not before its time",
  needed: "an SMS only instead of the email",
  counted: "counts exactly what is in it (law 3)",
  title: "the newest words",
  night: "not at night (law 17)",
  late: "not once it is useless (law 16)",
  secret: "a secret only where it may be (law 4)",
};

oracleProperty({
  id: "pong/moment",
  law: {
    statement:
      "For every request that a provider gets for the first time, everything about it was right at that moment: the address, the access, the switches, the consent, the hour, and that somebody still wants it.",
    authority:
      "docs/project/how-it-works.md, laws 2, 3, 4, 5, 16, 17, 20 and 21",
    limits:
      "One thing after the other. No clock changes in the zones of these histories. A request that is tried again after a doubt is judged by pong/once.",
  },
  owns: [
    "src/engine/delivering/askPerson.ts",
    "src/engine/delivering/isStillTrue.ts",
    "src/engine/delivering/judgeMessage.ts",
    "src/engine/delivering/judgeMessages.ts",
    "src/engine/delivering/judgeTiming.ts",
    "src/engine/hasFailed.ts",
    "src/engine/delivering/writeContent.ts",
    "src/engine/delivering/writeRequest.ts",
    "src/engine/people/getChoice.ts",
    "src/engine/people/getPreference.ts",
    "src/engine/people/isOn.ts",
    "src/engine/person/withdraw.ts",
    "src/engine/plugins/isNeverHeld.ts",
    "src/engine/plugins/waitUntilMorning.ts",
    "src/engine/sending/findPlace.ts",
    "src/engine/sending/getStart.ts",
    "src/engine/sending/move.ts",
    "src/engine/sending/spread.ts",
    "src/engine/time/findNextTime.ts",
    "src/engine/time/getLocalTime.ts",
  ],
  histories: createHistories(20261224),
  timeout: 30_000,
  resolve: resolveHistory,
  reached: (events, trace) => listReached(readPast(events, trace)),
  model: (events, trace) => listAllowed(readPast(events, trace)),
  driver: (events, observe) => driveHistory(events, observe),
  check: (_, trace, allowed) => {
    const threw = findThrow(trace);

    if (threw !== undefined) {
      return threw;
    }

    for (const one of allowed) {
      const { request } = one;
      const { ids, time, expires } = request;
      const at = `request ${request.number}`;
      const isSecret = request.text.includes("secret of");

      const verdict =
        differs(at, LAWS.address, request.address, one.address) ??
        differs(at, LAWS.seen, ids, one.seen) ??
        differs(at, LAWS.wanted, ids, one.wanted) ??
        differs(at, LAWS.asked, ids, one.asked) ??
        differs(at, LAWS.due, ids, one.due) ??
        differs(at, LAWS.needed, ids, one.needed) ??
        differs(at, LAWS.counted, request.count, new Set(ids).size) ??
        differs(at, LAWS.title, request.title, one.title) ??
        differs(at, LAWS.night, time, one.time) ??
        differs(at, LAWS.late, time < expires, true) ??
        differs(
          at,
          LAWS.late,
          expires >= one.expires.from && expires <= one.expires.until,
          true,
        ) ??
        differs(at, LAWS.secret, isSecret, one.text !== null);

      if (verdict !== undefined) {
        return verdict;
      }
    }

    return pass;
  },
  calibrations: [
    {
      name: "the old phone gets it",
      law: LAWS.address,
      history: { constructed: "a new phone a minute before" },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.address !== "bob new") {
            return null;
          }

          return [{ ...request, address: "bob old" }];
        }),
    },
    {
      name: "the deleted message is still in it",
      law: LAWS.seen,
      history: {
        constructed: "the last one of a group is deleted before it leaves",
      },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (!request.ids.includes("a2")) {
            return null;
          }

          return [{ ...request, ids: [...request.ids, "a3"], count: 2 }];
        }),
    },
    {
      name: "the deleted message is not in it, but still counted",
      law: LAWS.counted,
      history: {
        constructed: "the last one of a group is deleted before it leaves",
      },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (!request.ids.includes("a2")) {
            return null;
          }

          return [{ ...request, count: 2 }];
        }),
    },
    {
      name: "a push in the middle of the night",
      law: LAWS.night,
      history: { constructed: "a message at night in Tokyo" },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.channel !== "push" || request.time < 100) {
            return null;
          }

          return [{ ...request, time: 91 }];
        }),
    },
    {
      name: "a code in a push",
      law: LAWS.secret,
      history: { constructed: "news after a yes" },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.channel !== "push" || request.notification !== "code") {
            return null;
          }

          return [{ ...request, text: "secret of c1" }];
        }),
    },
    {
      name: "the email about two messages leaves with the push",
      law: LAWS.due,
      history: { constructed: "three messages in a room within a minute" },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.channel !== "email" || request.notification !== "chat") {
            return null;
          }

          return [{ ...request, time: 5 }];
        }),
    },
    {
      name: "a reminder at its old time",
      law: LAWS.due,
      history: { constructed: "a reminder moves before it is due" },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.notification !== "reminder") {
            return null;
          }

          return [{ ...request, time: 60 }];
        }),
    },
  ],
});
