import { differs, oracleProperty, pass, violation } from "@tanstack/oracles";
import { driveHistory } from "src/oracles/app/driveHistory";
import { changeFirst } from "src/oracles/histories/changeFirst";
import { changeRequests } from "src/oracles/histories/changeRequests";
import { createHistories } from "src/oracles/histories/createHistories";
import { resolveHistory } from "src/oracles/histories/resolveHistory";
import { findThrow } from "src/oracles/models/findThrow";
import { listReached } from "src/oracles/models/listReached";
import { listRepeated } from "src/oracles/models/listRepeated";
import { listReplies } from "src/oracles/models/listReplies";
import { readPast } from "src/oracles/models/readPast";
import { SendAnswer } from "src/oracles/types/SendAnswer";

/*
 * Nobody gets the same message twice on one channel.
 *
 *   notify.chat(a1), notify.chat(a1)                // -> "queued", "duplicate", and one push
 *   the push provider does not answer               // -> never again: it may have arrived
 *   the email provider does not answer              // -> again, with the same key and the same words
 *   the provider is busy                            // -> again, with a new key: it took nothing
 *   an SMS by hand, and then the email bounces      // -> still one SMS
 *
 * For every request that a provider gets:
 *   - nobody in it got the same message on this channel before, as far as anybody can know,
 *     except if the app asked for it once more by hand, after it did not work;
 *   - a key that was used before comes back only after a doubt, only on a channel that remembers it,
 *     and only for as long as somebody still wants it;
 *   - then everything else is the same, too.
 *
 * How the oracle knows: every message has an id that the driver writes into the content.
 * The model collects all requests about one id, and never looks at what Pong calls a delivery.
 *
 * Not here: a worker that dies, and two at the same time (the model of tear), three channels that
 * wait for each other (followers.test.ts), a planned message on two channels (moving.test.ts).
 */
const LAWS = {
  same: "the same message is new only once (law 7)",
  twice: "nobody gets it twice (laws 7 and 8)",
  key: "a key comes back only after a doubt (laws 8 and 9)",
  frozen: "tried again means exactly the same (law 9)",
};

oracleProperty({
  id: "pong/once",
  law: {
    statement:
      "For every message and channel, at most one request arrives or may have arrived, except if the app asked for it once more by hand after it did not work. A request that is tried again after a doubt has the same key and the same content.",
    authority: "docs/project/how-it-works.md, laws 7, 8 and 9",
    limits:
      "One worker that never dies. The provider is honest: what it says it took, it took once for each key.",
  },
  owns: [
    "src/engine/person/stopMessages.ts",
    "src/engine/person/withdraw.ts",
    "src/engine/sending/resend.ts",
    "src/engine/sending/sendToPerson.ts",
    "src/engine/settling/applyVerdicts.ts",
    "src/engine/settling/confirm.ts",
    "src/engine/settling/isNewestTry.ts",
    "src/engine/settling/isRemembered.ts",
    "src/engine/settling/tellFollowers.ts",
    "src/engine/settling/settle.ts",
  ],
  histories: createHistories(20261225),
  timeout: 30_000,
  resolve: resolveHistory,
  reached: (events, trace) => listReached(readPast(events, trace)),
  model: (events, trace) => {
    const past = readPast(events, trace);

    return {
      requests: listRepeated(past),
      replies: listReplies(past),
      answers: past.log.answers,
    };
  },
  driver: (events, observe) => driveHistory(events, observe),
  check: (_, trace, { requests, replies, answers }) => {
    const threw = findThrow(trace);

    if (threw !== undefined) {
      return threw;
    }

    for (const { event, may } of replies) {
      const status = answers.find((one) => one.event === event)?.status;

      if (status === undefined || !may.includes(status)) {
        return violation(`event ${event}`, `answered ${status}`, LAWS.same, {
          actual: status,
          expected: may,
        });
      }
    }

    for (const { request, fresh, isKeyFree, frozen } of requests) {
      const { address, notification, ids, count, title, text, expires } =
        request;

      const at = `request ${request.number}`;

      const verdict =
        differs(at, LAWS.twice, ids, fresh) ??
        differs(at, LAWS.key, isKeyFree, true) ??
        differs(
          at,
          LAWS.frozen,
          { address, notification, ids, count, title, text, expires },
          frozen,
        );

      if (verdict !== undefined) {
        return verdict;
      }
    }

    return pass;
  },
  calibrations: [
    {
      name: "the same message is queued twice",
      law: LAWS.same,
      history: { constructed: "a request that the app handles twice" },
      corrupt: (trace) =>
        changeFirst(trace, "answer", SendAnswer, (answer) => {
          if (answer.status !== "duplicate") {
            return null;
          }

          return [{ ...answer, status: "queued" }];
        }),
    },
    {
      name: "the provider gets the same push twice",
      law: LAWS.twice,
      history: { constructed: "three messages in a room within a minute" },
      corrupt: (trace) =>
        changeRequests(trace, (request) => [
          request,
          { ...request, number: 0, key: "another key" },
        ]),
    },
    {
      name: "tried again with other words",
      law: LAWS.frozen,
      history: {
        constructed: "a provider that remembers does not answer once",
      },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.channel !== "email" || request.answer === "timeout") {
            return null;
          }

          return [{ ...request, text: "secret of nobody" }];
        }),
    },
    {
      name: "the old key after a busy",
      law: LAWS.key,
      history: { constructed: "a provider that is busy once" },
      corrupt: (trace) =>
        changeRequests(trace, (request) => {
          if (request.channel !== "email" || request.answer === "busy") {
            return null;
          }

          return [{ ...request, key: "key 1" }];
        }),
    },
  ],
});
