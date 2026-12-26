import { given } from "src/contracts/given.fixture";
import { plain } from "src/contracts/plain.fixture";
import type { people } from "src/sample/people";
import { served } from "src/sample/server";
import type { Someone } from "src/types/Someone";
import { expectTypeOf } from "vitest";

declare const anybody: Someone<typeof people>;

export const verifyPerson = async () => {
  const user = served.person({ user: given.bob });
  const { all, each } = await user.settings();

  expectTypeOf(all).toEqualTypeOf<{
    push: boolean;
    email: boolean;
    inbox: boolean;
  }>();
  // @ts-expect-error only codes go by sms, and nobody can switch those off
  all.sms.valueOf();
  // @ts-expect-error the alerts of a team are not on the screen of a user
  all.slack.valueOf();
  // @ts-expect-error a user cannot switch the alerts of a team
  user.prefer({ slack: false });
  // @ts-expect-error nor see the switch of one
  each.orders.paymentFailed.slack.valueOf();

  const someone = await served.person(anybody).settings();

  // @ts-expect-error a user or a team: only one of them has this switch
  someone.each.orders.paymentFailed.slack.valueOf();

  // @ts-expect-error a switch that nothing respects: preferences() is not there
  plain.serve({}).person({ user: given.bob }).prefer({ push: false });
};
