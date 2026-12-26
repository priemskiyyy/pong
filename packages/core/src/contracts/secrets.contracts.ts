import { literal } from "src/contracts/literal.fixture";
import { note } from "src/contracts/note.fixture";
import { plain } from "src/contracts/plain.fixture";
import { app, notification } from "src/sample/pong";
import { secret } from "src/index";
import { z } from "zod";

const code = literal({
  ...note,
  kind: "urgent",
  data: { code: secret(z.string()) },
});

declare const isSealed: boolean;

export const verifySecrets = () => {
  notification({
    ...code,
    channels: { sms: { content: ({ code }) => ({ text: code }) } },
  });

  notification({
    ...code,
    channels: {
      push: {
        // @ts-expect-error a secret on the lock screen
        content: ({ code }) => ({ title: "", body: code }),
      },
    },
  });

  notification({
    ...code,
    channels: { email: "now" },
    // @ts-expect-error a secret in the common text
    content: ({ code }) => ({ title: code, text: "", opens: app.signIn({}) }),
  });

  notification({
    ...code,
    channels: { email: "now" },
    // @ts-expect-error a secret in the access check
    access: ({ code }) => code === "",
  });

  notification({
    ...code,
    channels: { email: "now" },
    // @ts-expect-error a secret decides what is the same
    unique: ({ code }) => code,
  });

  notification({
    ...code,
    data: { code: isSealed ? secret(z.string()) : z.string() },
    channels: { push: "now" },
    // @ts-expect-error a secret on some days is a secret on all days
    content: ({ code }) => ({ title: code, text: "", opens: app.signIn({}) }),
  });

  plain.notification({
    ...code,
    // @ts-expect-error a secret without secrets()
    data: { code: secret(z.string()) },
    channels: { email: "now" },
  });
};
