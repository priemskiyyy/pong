import { Text } from "react-email";
import { link, secret } from "src/index";
import { app, notification, user } from "src/sample/pong";
import { WORDS } from "src/sample/WORDS";
import { z } from "zod";

export const signInCode = notification({
  kind: "urgent",
  to: "user",
  data: { attempt: z.object({ id: z.string() }), code: secret(z.string()) },
  access: "everyone",
  channels: {
    email: {
      content: ({ to, code }) => ({
        subject: WORDS[to.locale].code,
        body: <Text>{code}</Text>,
      }),
    },
    sms: {
      when: { unless: "email" },
      content: ({ to, code }) => ({ text: WORDS[to.locale].isYourCode(code) }),
    },
  },
  expires: "10m",
  content: ({ to }) => ({
    title: WORDS[to.locale].code,
    text: WORDS[to.locale].openTheApp,
    opens: app.signIn({}),
  }),
});

export const invite = notification({
  kind: "activity",
  to: "guest",
  data: { from: user, team: z.object({ id: z.string(), name: z.string() }) },
  access: "everyone",
  channels: { email: "now" },
  content: ({ from, team }) => ({
    title: `${from.name} invited you`,
    text: `Join ${team.name}`,
    opens: link(`https://acme.com/join/${team.id}`),
  }),
});

export const issue = notification({
  kind: "news",
  to: "user",
  data: { issue: z.object({ number: z.number(), title: z.string() }) },
  access: "everyone",
  channels: { email: "now" },
  content: ({ issue }) => ({
    title: issue.title,
    text: `Issue ${issue.number}`,
    opens: app.signIn({}),
  }),
});
