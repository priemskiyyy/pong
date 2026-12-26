import { differs, oracleProperty, pass } from "@tanstack/oracles";
import type { Observation } from "@tanstack/oracles";
import fc from "fast-check";
import { hello } from "src/laws/hello.fixture";
import { bob, none } from "src/laws/people.fixture";
import { changeFirst } from "src/oracles/histories/changeFirst";
import { START } from "src/oracles/START";
import { pong } from "src/sample/pong";
import { createTestPong } from "src/testing/createTestPong";
import { z } from "zod";

const MINUTE = 60_000;
const WINDOW = 5;

const TOGETHER = "two leave together";
const REVERSED = "a later one is planned first";
const BY_SMS = "there is no phone, so it goes by sms";

/** One message is sent, some minutes after the one before, and maybe planned for later. Every time is in minutes. */
type Step = { wait: number; planned: number | null };

type Chat = { hasPhone: boolean; steps: Step[] };

const Left = z.object({ minute: z.number(), messages: z.number().array() });

const chat = pong.notification({
  ...hello,
  channels: {
    push: "now",
    sms: {
      when: { unless: "push" },
      content: ({ all }) => ({ text: all.map(({ n }) => n).join() }),
    },
  },
  group: { by: () => "all", within: "5m" },
  content: ({ all }) => ({
    ...hello.content(),
    title: all.map(({ n }) => n).join(),
  }),
});

const served = pong.serve({ a: { chat } });

/** The minute from which each message may leave. */
const listTimes = ({ steps }: Chat) => {
  let now = 0;

  return steps.map(({ wait, planned }) => {
    now += wait;

    return now + (planned ?? 0);
  });
};

const listLeft = (trace: Iterable<Observation>) =>
  [...trace].map(({ value }) => Left.parse(value));

/*
 * A chat never rings twice within its window, in whatever order its messages were sent or planned.
 *
 *   12:00, 12:01 and 12:02                        // -> 12:00, and 12:05 with two of them
 *   planned for 14:02, 14:01 and then 14:00       // -> 14:00, and 14:05 with two of them
 *   the same without a phone, so by sms           // -> the same
 *
 * For every group of up to six messages:
 *   - each message leaves once;
 *   - none leaves before the time that it was sent or planned for;
 *   - between two that leave, there is at least the window;
 *   - none waits longer than two windows.
 *
 * How the oracle knows: it adds up the minutes of the history. It says nothing about which
 * of the allowed times is taken.
 *
 * Not here: the night, a busy provider, and messages that are moved or cancelled (pong/time and tests).
 */
const LAWS = {
  once: "each of them once",
  early: "not before its time",
  apart: "one window between two of them (law 10)",
  late: "not later than two windows",
};

oracleProperty({
  id: "pong/windows",
  law: {
    statement:
      "Whatever the order in which messages of a group are sent or planned, two of them never leave within the window of each other, and none leaves before its own time.",
    authority: "docs/project/how-it-works.md, law 10",
    limits:
      "One person, one group and one worker. The provider takes everything, and there is no night.",
  },
  owns: [
    "src/engine/sending/findPlace.ts",
    "src/engine/sending/holdBack.ts",
    "src/engine/sending/spread.ts",
    "src/engine/settling/tellFollowers.ts",
  ],
  histories: {
    arbitrary: fc.record({
      hasPhone: fc.boolean(),
      steps: fc.array(
        fc.record({
          wait: fc.integer({ min: 0, max: 7 }),
          planned: fc.option(fc.integer({ min: 0, max: 20 })),
        }),
        { minLength: 1, maxLength: 6 },
      ),
    }),
    runs: 300,
    fixedSeeds: [20261229],
    states: [TOGETHER, REVERSED, BY_SMS],
    constructed: [
      {
        name: "the latest one is planned first",
        enters: [TOGETHER, REVERSED],
        build: () => ({
          hasPhone: true,
          steps: [
            { wait: 0, planned: 12 },
            { wait: 0, planned: 11 },
            { wait: 0, planned: 10 },
          ],
        }),
      },
      {
        name: "by sms, one now, and one planned for the next minute",
        enters: [REVERSED, BY_SMS],
        build: () => ({
          hasPhone: false,
          steps: [
            { wait: 0, planned: 1 },
            { wait: 0, planned: null },
          ],
        }),
      },
    ],
  },
  timeout: 30_000,
  reached: (history, trace) => {
    const times = listTimes(history);
    const states: string[] = [];

    if (listLeft(trace).some(({ messages }) => messages.length > 1)) {
      states.push(TOGETHER);
    }

    if (times.some((time, n) => time < (times[n - 1] ?? 0))) {
      states.push(REVERSED);
    }

    if (!history.hasPhone) {
      states.push(BY_SMS);
    }

    return states;
  },
  model: listTimes,
  driver: async ({ hasPhone, steps }, observe) => {
    const push = hasPhone ? bob.addresses.push : [];

    const { notify, advance, outbox } = createTestPong(served, {
      now: new Date(START),
      people: { user: [{ ...bob, addresses: { ...bob.addresses, push } }] },
    });

    for (const [n, { wait, planned }] of steps.entries()) {
      await advance(`${wait}m`);

      const now = steps
        .slice(0, n + 1)
        .reduce((sum, step) => sum + step.wait, 0);

      await notify.a.chat(
        { to: bob, n },
        planned === null
          ? none
          : { ...none, at: new Date(START + (now + planned) * MINUTE) },
      );
    }

    await advance("1d");

    const sent = [
      ...outbox.push.map(({ at, content }) => ({ at, text: content.title })),
      ...outbox.sms.map(({ at, content }) => ({ at, text: content.text })),
    ];

    for (const { at, text } of sent) {
      observe("left", {
        minute: (at.getTime() - START) / MINUTE,
        messages: text.split(",").map(Number),
      });
    }
  },
  check: (_, trace, times) => {
    const left = listLeft(trace);
    const all = left.flatMap(({ messages }) => messages);

    const once = differs(
      "all",
      LAWS.once,
      all.sort((one, other) => one - other),
      times.map((__, n) => n),
    );

    if (once !== undefined) {
      return once;
    }

    for (const [index, { minute, messages }] of left.entries()) {
      const at = `the one in minute ${minute}`;
      const last = left[index - 1]?.minute ?? -Infinity;
      const own = messages.map((n) => times[n] ?? 0);

      const verdict =
        differs(at, LAWS.apart, minute - last >= WINDOW, true) ??
        differs(at, LAWS.early, minute >= Math.max(...own), true) ??
        differs(at, LAWS.late, minute <= Math.min(...own) + 2 * WINDOW, true);

      if (verdict !== undefined) {
        return verdict;
      }
    }

    return pass;
  },
  calibrations: [
    {
      name: "one gets lost",
      law: LAWS.once,
      corrupt: (trace) => changeFirst(trace, "left", Left, () => []),
    },
    {
      name: "a minute too early",
      law: LAWS.early,
      corrupt: (trace) =>
        changeFirst(trace, "left", Left, (one) => [
          { ...one, minute: one.minute - 1 },
        ]),
    },
    {
      name: "the second one right after the first",
      law: LAWS.apart,
      history: { constructed: "the latest one is planned first" },
      corrupt: (trace) =>
        changeFirst(trace, "left", Left, (one) => {
          if (one.minute === 10) {
            return null;
          }

          return [{ ...one, minute: 12 }];
        }),
    },
    {
      name: "an hour too late",
      law: LAWS.late,
      history: {
        constructed: "by sms, one now, and one planned for the next minute",
      },
      corrupt: (trace) =>
        changeFirst(trace, "left", Left, (one) => {
          if (one.minute === 0) {
            return null;
          }

          return [{ ...one, minute: 60 }];
        }),
    },
  ],
});
