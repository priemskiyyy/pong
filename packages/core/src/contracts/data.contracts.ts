import { note } from "src/contracts/note.fixture";
import { app, notification } from "src/sample/pong";
import { z } from "zod";

/** What is sent waits in a database, so it has to survive one. */
export const verifyData = () => {
  notification({
    ...note,
    data: {
      when: z.iso.datetime().transform((when) => new Date(when)),
    },
    channels: { push: "now" },
    content: ({ when }) => ({
      title: when.toISOString(),
      text: "",
      opens: app.signIn({}),
    }),
  });

  notification({
    ...note,
    // @ts-expect-error a date is a string in a database: z.iso.datetime()
    data: { when: z.date() },
    channels: { push: "now" },
  });

  notification({
    ...note,
    // @ts-expect-error a function cannot wait in a database
    data: { run: z.custom<() => void>() },
    channels: { push: "now" },
  });
};
