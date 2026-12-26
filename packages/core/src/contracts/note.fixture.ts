import { literal } from "src/contracts/literal.fixture";
import { app, message, room } from "src/sample/pong";

/** A correct notification without its channels, so that a mistake stands alone. */
export const note = literal({
  kind: "activity",
  to: "user",
  data: { message, room },
  access: "everyone",
  content: () => ({ title: "", text: "", opens: app.signIn({}) }),
});
