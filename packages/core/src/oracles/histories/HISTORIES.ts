import fc from "fast-check";
import type { Arbitrary } from "fast-check";
import { LONGEST } from "src/oracles/histories/LONGEST";
import type { HistoryStep } from "src/oracles/types/HistoryStep";

const person = fc.constantFrom("bob", "ann");
const channel = fc.constantFrom("push", "email", "sms");
const pick = fc.nat({ max: 3 });
const choice = fc.nat({ max: 2 });

const STEPS: { weight: number; arbitrary: Arbitrary<HistoryStep> }[] = [
  {
    weight: 6,
    arbitrary: fc.record({
      type: fc.constant("chat"),
      person,
      id: fc.constantFrom("a1", "a2", "a3", "b1"),
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({
      type: fc.constant("code"),
      person,
      id: fc.constantFrom("c1", "c2"),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      type: fc.constant("digest"),
      person,
      id: fc.constantFrom("d1", "d2"),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      type: fc.constant("reminder"),
      person,
      id: fc.constant("r1"),
      title: fc.constantFrom("Ten", "Eleven"),
      wait: fc.constantFrom(0, 5, 60, 700),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      type: fc.constant("by hand"),
      pick,
      channel: choice,
    }),
  },
  { weight: 2, arbitrary: fc.record({ type: fc.constant("seen"), pick }) },
  { weight: 2, arbitrary: fc.record({ type: fc.constant("cancelled"), pick }) },
  {
    weight: 3,
    arbitrary: fc.record({
      type: fc.constant("prefer"),
      person,
      notification: fc.constantFrom("chat", "digest", "digest", "reminder"),
      channel: choice,
      isWanted: fc.boolean(),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      type: fc.constant("switch"),
      person,
      channel,
      isOn: fc.boolean(),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      type: fc.constant("address"),
      person,
      channel,
      address: fc.constantFrom(null, "old", "new"),
    }),
  },
  { weight: 1, arbitrary: fc.record({ type: fc.constant("deleted"), pick }) },
  {
    weight: 2,
    arbitrary: fc.record({
      type: fc.constant("member"),
      person,
      room: fc.constantFrom("a", "b"),
      isMember: fc.boolean(),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      type: fc.constant("broken"),
      isBroken: fc.boolean(),
    }),
  },
  {
    weight: 5,
    arbitrary: fc.record({
      type: fc.constant("trouble"),
      channel,
      trouble: fc.constantFrom(
        "refused",
        "address-gone",
        "unwanted",
        "busy",
        "busy",
        "timeout",
        "crash",
      ),
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({
      type: fc.constant("confirmed"),
      pick,
      channel: choice,
      status: fc.constantFrom(
        "delivered",
        "address-gone",
        "refused",
        "unwanted",
        "complained",
      ),
      isOld: fc.boolean(),
    }),
  },
  { weight: 1, arbitrary: fc.record({ type: fc.constant("renamed") }) },
  {
    weight: 14,
    arbitrary: fc.record({
      type: fc.constant("pass"),
      minutes: fc.oneof(
        fc.constantFrom(0, 1, 5, 60, 240, 600, 1500),
        fc.nat({ max: 2000 }),
      ),
    }),
  },
];

/** Days in the life of an app: people send, look, change their minds and move, and providers have bad days. */
export const HISTORIES: Arbitrary<HistoryStep[]> = fc.array(
  fc.oneof(...STEPS),
  { minLength: 1, maxLength: LONGEST, size: "max" },
);
