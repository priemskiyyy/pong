import { given } from "src/contracts/given.fixture";
import { notify } from "src/sample/server";

const { tx, bob, ops, message, room, order } = given;

export const verifySending = () => {
  // @ts-expect-error which transaction? nobody said
  notify.chat.newMessage({ to: bob, message, room });
  // @ts-expect-error no such notification
  notify.chat.newMesage({ to: bob, message, room }, { tx });
  // @ts-expect-error a team is not a person
  notify.chat.newMessage({ to: ops, message, room }, { tx });
  // @ts-expect-error a message is not a room
  notify.chat.newMessage({ to: bob, message, room: message }, { tx });
  // @ts-expect-error the room is missing
  notify.chat.newMessage({ to: bob, message }, { tx });

  notify.orders.changed(
    // @ts-expect-error refunded, but how much?
    { to: bob, order, change: { type: "refunded" } },
    { tx },
  );

  notify.chat.incomingCall(
    { to: bob, call: { id: "" }, room, from: bob },
    // @ts-expect-error a call has no email
    { tx, only: ["email"] },
  );

  // @ts-expect-error only nothing
  notify.chat.newMessage({ to: bob, message, room }, { tx, only: [] });

  notify.chat.newMessage(
    { to: bob, message, room },
    // @ts-expect-error a clock without a time
    { tx, at: { next: "nine" } },
  );

  notify.chat.newMessage(
    { to: bob, message, room },
    // @ts-expect-error a clock shows 09:00
    { tx, at: { next: "9:00" } },
  );

  notify.chat.newMessage(
    { to: bob, message, room },
    { tx, at: { on: "2026-03-03", time: "09:00" } },
  );

  notify.chat.newMessage(
    { to: bob, message, room },
    // @ts-expect-error on that day, but when?
    { tx, at: { on: "2026-03-03" } },
  );

  notify.chat.newMessage(
    { to: bob, message, room },
    // @ts-expect-error the next time, or on that day?
    { tx, at: { next: "09:00", on: "2026-03-03" } },
  );

  notify.chat.newMessage(
    { to: bob, message, room },
    // @ts-expect-error a moment is no day: it depends on where somebody is
    { tx, at: { on: new Date(), time: "09:00" } },
  );

  // @ts-expect-error seen, but what?
  notify.chat.newMessage.seen({ to: bob });
  // @ts-expect-error cancel for everybody, but what?
  notify.chat.newMessage.cancel({});
  // @ts-expect-error a private message to everybody
  notify.chat.newMessage.broadcast({ message, room }, { max: 1 });

  notify.account.issue.broadcast(
    { issue: { number: 1, title: "" } },
    // @ts-expect-error to everybody: how many at most?
    { audience: async () => [bob] },
  );

  // @ts-expect-error a code cannot be searched
  notify.account.signInCode.explain({ to: bob, code: "" });
  // @ts-expect-error sign-in codes cannot be switched off
  notify.account.signInCode.prefer({ to: bob, channels: { sms: false } });
  // @ts-expect-error news has no push to switch off
  notify.account.issue.prefer({ to: bob, channels: { push: false } });
};
