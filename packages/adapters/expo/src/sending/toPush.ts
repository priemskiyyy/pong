import type { Kind, Outgoing } from "@priemskiyyy/pong";
import type { ExpoPushMessage } from "expo-server-sdk";
import { getSize } from "src/sending/getSize";
import { shorten } from "src/sending/shorten";
import type { OnePush } from "src/types/internal/OnePush";
import type { PushAddress } from "src/types/PushAddress";
import type { PushWords } from "src/types/PushWords";

const TITLE = 500;
const BODY = 2000;

/** For the words and the data. Apple and Google take 4 KiB, and the rest belongs to the fields around them. */
const ALL = 3500;

/** With less room than this, nobody could read what a push says. */
const FEW = 100;

type Loudness = Pick<
  ExpoPushMessage,
  "interruptionLevel" | "priority" | "sound"
>;

/** `time-sensitive` breaks through at night, if the app has the right for it. */
const LOUDNESS: { [Name in Kind]: Loudness } = {
  urgent: {
    interruptionLevel: "time-sensitive",
    priority: "high",
    sound: "default",
  },
  activity: { interruptionLevel: "active", priority: "high", sound: "default" },
  news: { interruptionLevel: "passive", priority: "normal", sound: null },
};

/** A push as Expo takes it. `data` is what the app on the phone gets. `null` if it leaves no room for the words. */
export const toPush = (
  {
    address,
    content: { title, body, badge },
    expires,
    notification,
    group,
  }: Outgoing<PushAddress, PushWords>,
  data: { [name: string]: unknown },
): OnePush | null => {
  const short = shorten(title, TITLE);
  const left = ALL - getSize({ title: short, data });

  if (left < Math.min(getSize(body), FEW)) {
    return null;
  }

  return {
    to: address.token,
    title: short,
    body: shorten(body, Math.min(BODY, left)),
    data,
    ...(badge !== undefined && { badge }),
    ...LOUDNESS[notification.kind],
    // Rounded down: a call that is over does not ring for another second.
    expiration: Math.floor(expires.getTime() / 1000),
    // The first one replaces the last push of the group on an iPhone, and the second one on Android.
    ...(group !== null && { collapseId: group.id, tag: group.id }),
  };
};
