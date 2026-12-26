import { literal } from "src/contracts/literal.fixture";
import { note } from "src/contracts/note.fixture";
import { plain } from "src/contracts/plain.fixture";
import { notification } from "src/sample/pong";

export const verifyTiming = () => {
  notification({
    ...note,
    channels: { push: "now", sms: { unless: "push" } },
  });

  notification({
    ...note,
    channels: { inbox: "now", email: { default: "off" } },
  });

  notification({
    ...note,
    channels: {
      // @ts-expect-error only without push, but this one has no push
      sms: { unless: "push" },
    },
  });

  notification({
    ...note,
    channels: {
      push: "now",
      // @ts-expect-error only without email, but this one has no email
      sms: { unless: "email" },
    },
  });

  notification({
    ...note,
    channels: {
      // @ts-expect-error unless itself
      push: { unless: "push" },
    },
  });

  const late = literal({ push: "now", sms: { after: "5m", unless: "push" } });

  notification({
    ...note,
    // @ts-expect-error five minutes later unless push: there is no such time, also in a shared piece
    channels: late,
  });

  notification({
    ...note,
    kind: "urgent",
    channels: {
      // @ts-expect-error a sign-in code that comes an hour later
      email: { after: "1h", unless: "seen" },
    },
  });

  notification({
    ...note,
    channels: {
      // @ts-expect-error an hour later, and also if they saw it? nobody said
      email: { after: "1h" },
    },
  });

  notification({
    ...note,
    channels: {
      // @ts-expect-error unless seen, but right away
      email: { unless: "seen" },
    },
  });

  notification({
    ...note,
    channels: {
      push: "now",
      email: {
        after: "1h",
        unless: "seen",
        // @ts-expect-error two places for the time: with content, it stands in `when`
        content: () => ({ subject: "", body: "" }),
      },
    },
  });

  notification({
    ...note,
    channels: {
      push: "now",
      // @ts-expect-error off, and an hour later: the time stands in `when`
      email: { after: "1h", unless: "seen", default: "off" },
    },
  });

  notification({
    ...note,
    kind: "urgent",
    channels: {
      // @ts-expect-error a code that is off by default
      push: { default: "off" },
    },
  });

  plain.notification({
    ...note,
    channels: {
      // @ts-expect-error off by default, but nobody could switch it on
      push: { default: "off" },
    },
  });
};
