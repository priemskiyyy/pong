import { note } from "src/contracts/note.fixture";
import { db } from "src/sample/db";
import { app, notification, room } from "src/sample/pong";
import { link } from "src/index";
import { z } from "zod";

const { content } = note;

export const verifyNotification = () => {
  notification({ ...note, channels: { push: "now" } });

  // @ts-expect-error who may see it? nobody said
  notification({
    kind: "activity",
    to: "user",
    data: { room },
    content,
    channels: { push: "now" },
  });

  // @ts-expect-error how does it get there? nobody said
  notification(note);

  notification({
    ...note,
    // @ts-expect-error a list of channels, but an empty one
    channels: {},
  });

  notification({
    ...note,
    // @ts-expect-error no such kind
    kind: "urgnt",
    channels: { push: "now" },
  });

  notification({
    ...note,
    // @ts-expect-error nobody knows who that is
    to: "admin",
    channels: { slack: "now" },
  });

  notification({
    ...note,
    kind: "urgent",
    channels: { push: "now" },
    // @ts-expect-error a sign-in code that waits for the next one
    group: { by: () => 1, within: "2m" },
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error a time without a unit
    expires: "5",
  });

  notification({
    ...note,
    channels: { push: "now" },
    content: ({ room }) => ({
      // @ts-expect-error a typo in the content
      title: room.nmae,
      text: "",
      opens: app.room(room),
    }),
  });

  notification({
    ...note,
    channels: { push: "now" },
    content: ({ message }) => ({
      title: "",
      text: "",
      // @ts-expect-error a message opens no room
      opens: app.room(message),
    }),
  });

  notification({
    ...note,
    channels: { push: "now" },
    content: () => ({
      title: "",
      text: "",
      // @ts-expect-error a push cannot open a page that is not in the app
      opens: link("https://acme.example"),
    }),
  });

  notification({
    ...note,
    channels: { email: "now" },
    content: () => ({
      title: "",
      text: "",
      opens: link("https://acme.example"),
    }),
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error a room is not a message
    access: ({ to, room }) => db.canRead(to, room),
  });

  notification({
    ...note,
    // @ts-expect-error `count` is a word of Pong
    data: { count: z.number() },
    channels: { push: "now" },
  });

  notification({
    ...note,
    // @ts-expect-error `now` is a word of Pong
    data: { now: z.iso.datetime() },
    channels: { push: "now" },
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error the time is never the same, so everything would be new
    unique: ({ now }) => now,
  });

  notification({
    ...note,
    channels: {
      // @ts-expect-error an email needs a subject
      email: { content: () => ({ body: null }) },
    },
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error unique by something that is not there
    unique: ({ comment }) => comment,
  });

  notification({
    ...note,
    channels: { push: "now" },
    content: ({
      // @ts-expect-error news says how to leave, other messages have nothing to leave
      unsubscribe,
    }) => ({ title: unsubscribe, text: "", opens: app.signIn({}) }),
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error five, but in what time?
    limit: { max: 5 },
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error still true? a typo
    relevant: ({ message }) => message.opne,
  });
};
