import { match } from "ts-pattern";
import { given } from "src/contracts/given.fixture";
import { channels } from "src/sample/channels";
import * as chat from "src/sample/chat.notifications";
import { people } from "src/sample/people";
import { pong } from "src/sample/pong";
import { respond, served } from "src/sample/server";
import { channel, memory, Pong } from "src/index";
import type { Outcome } from "src/types/Outcome";
import { z } from "zod";

declare const outcome: Outcome<"limits">;

const fax = new Pong({
  store: memory(),
  channels: {
    fax: channel({
      address: z.string(),
      content: ({ title }) => ({ title }),
      send: async () => ({ status: "submitted" }),
    }),
  },
  people: {
    robot: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { fax: "" },
      })),
  },
  plugins: [],
  mode: "live",
});

const nobody = new Pong({
  store: memory(),
  channels,
  people: { admin: people.user },
  plugins: [],
  mode: "live",
});

export const verifyServing = () => {
  pong.serve({ chat }, { renamed: { "chat.message": "chat.newMessage" } });

  // @ts-expect-error not served, so it cannot be sent
  pong.serve({ chat }).notify.account.signInCode.cancel({});

  pong.serve(
    { chat },
    // @ts-expect-error renamed to something that is not there
    { renamed: { "chat.message": "chat.newMesage" } },
  );

  // @ts-expect-error a notification needs a feature, and only this one is wrong
  pong.serve({ chat, newMessage: chat.newMessage });

  // @ts-expect-error made for an app with push and email, this one has a fax
  fax.serve({ chat });
  // @ts-expect-error made for users, and this app only has admins
  nobody.serve({ chat });

  // @ts-expect-error slack never tells us later
  pong.confirm.slack({ id: "" }, { status: "delivered" });
  // @ts-expect-error whose inbox?
  respond(new Request("https://acme.example"), { as: {} });
  // @ts-expect-error whose settings?
  served.person({});
  // @ts-expect-error no such channel to switch off
  served.person({ user: given.bob }).prefer({ fax: false });

  served
    .person({ team: given.ops })
    .settings()
    .then(({ each }) => {
      each.orders.paymentFailed.slack.valueOf();
      // @ts-expect-error settings of a team: alerts, but no chat
      each.chat.newMessage.push.valueOf();
    });

  // @ts-expect-error stopped by a plugin that is not there
  match(outcome).with({ status: "dropped", by: "quietHours" }, () => 1);

  match(outcome)
    .with({ status: "pending" }, () => 1)
    .with({ status: "submitted" }, () => 1)
    .with({ status: "delivered" }, () => 1)
    .with({ status: "dropped" }, () => 1)
    .with({ status: "skipped" }, () => 1)
    .with({ status: "failed" }, () => 1)
    // @ts-expect-error nobody knows is an outcome too
    .exhaustive();
};
