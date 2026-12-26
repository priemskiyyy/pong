import { settle } from "src/engine/settling/settle";
import { toDelivery } from "src/testing/store/toDelivery";
import { toMember } from "src/testing/store/toMember";
import { expect, test } from "vitest";

const request = {
  key: "k",
  began: 1000,
  expires: 9000,
  body: "{}",
  isSealed: false,
  seats: 1,
  messages: [],
  batch: null,
};

test("busy, and nobody waits for any of them: no empty delivery stays behind", () => {
  const delivery = toDelivery("one", {
    messages: [
      toMember("a", { stopped: "seen" }),
      toMember("b", { stopped: "cancelled" }),
    ],
  });

  expect(
    settle(
      delivery,
      { request, doubt: null },
      { status: "busy", after: null },
      { remembers: null, now: 2000 },
    ),
  ).toEqual({
    deliveries: [],
    outcomes: new Map([
      ["a", { status: "dropped", by: "seen" }],
      ["b", { status: "dropped", by: "cancelled" }],
    ]),
  });
});
