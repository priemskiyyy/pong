import { app } from "src/sample/pong";
import { z } from "zod";

const kind: "activity" = "activity";
const to: "user" = "user";
const access: "everyone" = "everyone";

/** The parts of a notification that a test does not care about. */
export const hello = {
  kind,
  to,
  access,
  data: { n: z.number() },
  content: () => ({ title: "Hello", text: "", opens: app.signIn({}) }),
};
