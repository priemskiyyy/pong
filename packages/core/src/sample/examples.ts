import type { ExamplesOf } from "src/index";
import type { Database } from "src/sample/Database";
import { MessageId } from "src/sample/ids/MessageId";
import { OrderId } from "src/sample/ids/OrderId";
import { RoomId } from "src/sample/ids/RoomId";
import { UserId } from "src/sample/ids/UserId";
import type { served } from "src/sample/server";

const message = {
  id: MessageId.parse("m1"),
  text: "See you at five?",
  from: { name: "Ann" },
};

const room = { id: RoomId.parse("design"), name: "Design" };
const order = { id: OrderId.parse("o1"), name: "Blue chair", total: 120 };

const ann = {
  id: UserId.parse("ann"),
  name: "Ann",
  locale: "en",
  zone: "America/New_York",
  tokens: [],
  email: null,
  phone: null,
} satisfies Awaited<ReturnType<Database["users"]>>[number];

/** One for each notification, and one more wherever the words depend on what happened. */
export const examples = {
  chat: {
    newMessage: [{ data: { message, room }, loaded: { message, room } }],
    incomingCall: [
      {
        data: { call: { id: "c1" }, room, from: ann },
        loaded: { room, from: ann },
      },
    ],
  },
  orders: {
    changed: [
      {
        data: {
          order,
          change: { type: "shipped", carrier: { name: "DHL" } },
        },
        loaded: { order },
      },
      { data: { order, change: { type: "delivered" } }, loaded: { order } },
      {
        data: { order, change: { type: "refunded", amount: 20 } },
        loaded: { order },
      },
    ],
    receipt: [{ data: { order }, loaded: { order } }],
    paymentFailed: [
      { data: { payment: { id: "p1" }, order }, loaded: { order } },
    ],
  },
  account: {
    signInCode: [{ data: { attempt: { id: "a1" }, code: "123456" } }],
    invite: [
      {
        data: { from: ann, team: { id: "t1", name: "Design" } },
        loaded: { from: ann },
      },
    ],
    issue: [{ data: { issue: { number: 12, title: "What is new" } } }],
  },
} satisfies ExamplesOf<typeof served>;
