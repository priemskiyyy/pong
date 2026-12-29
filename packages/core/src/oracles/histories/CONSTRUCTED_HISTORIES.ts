import { LONGEST } from "src/oracles/histories/LONGEST";
import type { HistoryStep } from "src/oracles/types/HistoryStep";

type Scene = { name: string; enters: string[]; steps: HistoryStep[] };

const pass = (minutes: number): HistoryStep => ({ type: "pass", minutes });
const chat = (id: string): HistoryStep => ({ type: "chat", person: "bob", id });

/** In the order of the channels of a notification. */
const PUSH = 0;
const EMAIL = 1;
const SMS = 2;

const byHand = (channel: number): HistoryStep => ({
  type: "by hand",
  pick: 0,
  channel,
});

const confirmed = (
  channel: number,
  status: Extract<HistoryStep, { type: "confirmed" }>["status"],
  { isOld } = { isOld: false },
): HistoryStep => ({ type: "confirmed", pick: 0, channel, status, isOld });

const CODE: HistoryStep = { type: "code", person: "bob", id: "c1" };

/** Bob wants to be pushed for chats, also if he said no before. */
const YES: HistoryStep = {
  type: "prefer",
  person: "bob",
  notification: "chat",
  channel: PUSH,
  isWanted: true,
};

const BUSY: HistoryStep = {
  type: "trouble",
  channel: "email",
  trouble: "busy",
};

const remind = (title: string): HistoryStep => ({
  type: "reminder",
  person: "bob",
  id: "r1",
  title,
  wait: 60,
});

const SCENES: Scene[] = [
  {
    name: "three messages in a room within a minute",
    enters: ["two in one message"],
    steps: [chat("a1"), pass(0), chat("a2"), chat("a3"), pass(5)],
  },
  {
    name: "a request that the app handles twice",
    enters: ["the same message again"],
    steps: [chat("a1"), chat("a1"), pass(0)],
  },
  {
    name: "the last one of a group is deleted before it leaves",
    enters: ["the newest of a group is gone"],
    steps: [
      chat("a1"),
      pass(0),
      chat("a2"),
      chat("a3"),
      { type: "deleted", pick: 0 },
      pass(5),
    ],
  },
  {
    name: "somebody looks one minute before the email",
    enters: ["seen before the email"],
    steps: [chat("a1"), pass(59), { type: "seen", pick: 0 }, pass(5)],
  },
  {
    name: "the SMS was not needed, and then the email bounces",
    enters: ["the email bounced after the SMS was skipped"],
    steps: [CODE, pass(1), confirmed(EMAIL, "address-gone"), pass(1)],
  },
  {
    name: "somebody asks for an SMS, and then the email bounces",
    enters: ["the email bounced after an SMS by hand"],
    steps: [
      CODE,
      pass(1),
      byHand(SMS),
      pass(1),
      confirmed(EMAIL, "address-gone"),
      pass(1),
    ],
  },
  {
    name: "a late word about a push that was tried again by hand",
    enters: ["the first request bounced after a second one by hand"],
    steps: [
      chat("a1"),
      pass(0),
      confirmed(PUSH, "refused"),
      byHand(PUSH),
      pass(5),
      confirmed(PUSH, "address-gone", { isOld: true }),
      pass(1),
    ],
  },
  {
    name: "a deploy with new names while a group is collected",
    enters: ["renamed while something waits"],
    steps: [chat("a1"), pass(0), chat("a2"), { type: "renamed" }, pass(5)],
  },
  {
    name: "a reminder moves before it is due",
    enters: ["moved while it waits"],
    steps: [remind("Ten"), pass(30), remind("Eleven"), pass(120)],
  },
  {
    name: "cancelled and written again",
    enters: ["sent again after it was cancelled"],
    steps: [
      chat("a1"),
      pass(0),
      { type: "cancelled", pick: 0 },
      chat("a1"),
      pass(5),
    ],
  },
  {
    name: "switched off a minute before",
    enters: ["switched off while it waits"],
    steps: [
      chat("a1"),
      pass(0),
      chat("a2"),
      {
        type: "prefer",
        person: "bob",
        notification: "chat",
        channel: PUSH,
        isWanted: false,
      },
      pass(5),
    ],
  },
  {
    name: "news after a yes",
    enters: ["a yes to news", "a code in the middle of a crowd"],
    steps: [
      {
        type: "prefer",
        person: "bob",
        notification: "digest",
        channel: EMAIL,
        isWanted: true,
      },
      { type: "digest", person: "bob", id: "d1" },
      CODE,
      pass(1),
    ],
  },
  {
    name: "a complaint, and the next message",
    enters: ["a complaint"],
    steps: [
      chat("a1"),
      pass(0),
      confirmed(PUSH, "complained"),
      chat("a2"),
      pass(5),
    ],
  },
  {
    name: "a dead address, then a complaint about it, and the next message",
    enters: ["a complaint after a bounce"],
    steps: [
      chat("a1"),
      pass(0),
      confirmed(PUSH, "address-gone"),
      confirmed(PUSH, "complained"),
      chat("a2"),
      pass(5),
    ],
  },
  {
    name: "a complaint, then a yes, and the same complaint once more",
    enters: ["the same complaint again"],
    steps: [
      chat("a1"),
      pass(0),
      confirmed(PUSH, "complained"),
      YES,
      confirmed(PUSH, "complained"),
      chat("a2"),
      pass(5),
    ],
  },
  {
    name: "a bounce with a complaint, then a yes, and both once more",
    enters: ["the same complaint again", "a complaint after a bounce"],
    steps: [
      chat("a1"),
      pass(0),
      confirmed(PUSH, "refused"),
      confirmed(PUSH, "complained"),
      YES,
      confirmed(PUSH, "refused"),
      confirmed(PUSH, "complained"),
      chat("a2"),
      pass(5),
    ],
  },
  {
    name: "a bounce because of an old complaint, then a yes, and the same once more",
    enters: ["the same complaint again", "a complaint later, and no arrival"],
    steps: [
      chat("a1"),
      pass(0),
      confirmed(PUSH, "unwanted"),
      YES,
      confirmed(PUSH, "unwanted"),
      chat("a2"),
      pass(5),
    ],
  },
  {
    name: "a code bounces because of an old complaint, so the SMS goes",
    enters: [
      "a complaint later, and no arrival",
      "the email bounced after the SMS was skipped",
    ],
    steps: [CODE, pass(0), confirmed(EMAIL, "unwanted"), pass(5)],
  },
  {
    name: "the provider knows of a complaint already, and the next message",
    enters: ["a complaint at once"],
    steps: [
      { type: "trouble", channel: "push", trouble: "unwanted" },
      chat("a1"),
      pass(5),
      chat("a2"),
      pass(5),
    ],
  },
  {
    name: "a bounce, and then a complaint about the same email",
    enters: ["a complaint after a bounce"],
    steps: [
      CODE,
      pass(0),
      confirmed(EMAIL, "address-gone"),
      confirmed(EMAIL, "complained"),
      pass(5),
    ],
  },
  {
    name: "a new phone a minute before",
    enters: ["moved to a new address while it waits"],
    steps: [
      chat("a1"),
      pass(0),
      chat("a2"),
      { type: "address", person: "bob", channel: "push", address: "new" },
      pass(5),
    ],
  },
  {
    name: "a message at night in Tokyo",
    enters: ["waited for the morning"],
    steps: [pass(90), { type: "chat", person: "ann", id: "a1" }, pass(700)],
  },
  {
    name: "a provider that is busy once",
    enters: ["tried again after a busy"],
    steps: [BUSY, CODE, pass(5)],
  },
  {
    name: "a provider that remembers does not answer once",
    enters: ["tried again after a doubt"],
    steps: [
      { type: "trouble", channel: "email", trouble: "timeout" },
      CODE,
      pass(5),
    ],
  },
  {
    name: "a provider that forgets does not answer",
    enters: ["nobody knows"],
    steps: [
      { type: "trouble", channel: "push", trouble: "crash" },
      chat("a1"),
      pass(5),
    ],
  },
  {
    name: "a provider that is busy for longer than a code lives",
    enters: ["useless before the provider took it"],
    steps: [BUSY, BUSY, BUSY, BUSY, BUSY, CODE, pass(30)],
  },
  {
    name: "one of a group is seen before the provider refuses what it did not answer",
    enters: ["seen while nobody knew whether it arrived"],
    steps: [
      { type: "trouble", channel: "email", trouble: "timeout" },
      chat("a1"),
      chat("a2"),
      pass(60),
      { type: "trouble", channel: "email", trouble: "refused" },
      { type: "seen", pick: 0 },
      pass(5),
    ],
  },
];

/** A scene that is always the same, and after it, whatever was generated. */
export const CONSTRUCTED_HISTORIES = SCENES.map(({ name, enters, steps }) => ({
  name,
  enters,
  build: (generated: HistoryStep[]) =>
    [...steps, ...generated].slice(0, LONGEST),
}));
