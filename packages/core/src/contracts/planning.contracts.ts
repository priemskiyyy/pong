import { ann, bob, design, toMessage } from "src/laws/people.fixture";
import { served } from "src/sample/server";
import { match } from "ts-pattern";

const { newMessage } = served.notify.chat;
const message = { message: toMessage("m1"), room: design };

export const verifyPlanning = async () => {
  const planned = await newMessage.plan({ to: bob, ...message });

  // @ts-expect-error a plan is for one person, because everybody has another evening
  await newMessage.plan({ to: [bob, ann], ...message });
  // @ts-expect-error nothing is written, so there is no transaction
  await newMessage.plan({ to: bob, ...message }, { tx: "none" });
  // @ts-expect-error this one has no text message
  await newMessage.plan({ to: bob, ...message }, { only: ["sms"] });

  // @ts-expect-error a duplicate has no channels, so look at the status first
  const early = planned.channels.push;

  if (planned.status === "duplicate" || planned.status === "limited") {
    return early;
  }

  // @ts-expect-error a channel that was left out with only is null
  const late = planned.channels.push.at;

  const held = planned.channels.email?.held?.by;

  // @ts-expect-error no plugin of this app has this name
  const isHeld = held === "quietHour";

  return match(planned.status)
    .with("queued", () => [isHeld, late])
    .with("moved", () => held === "quietHours")
    .exhaustive();
};
