import { HeldClock } from "src/engine/time/HeldClock";
import { hello } from "src/laws/hello.fixture";
import { bob, guest, noon } from "src/laws/people.fixture";
import { pretend } from "src/laws/pretend.fixture";
import { pong } from "src/sample/pong";
import { MemoryDatabase } from "src/store/MemoryDatabase";
import { checkLock } from "src/testing";
import { startWorld } from "src/testing/startWorld";
import type { CheckedLock } from "src/types/CheckedLock";
import type { AnyServed } from "src/types/internal/AnyServed";
import type { Values } from "src/types/internal/Values";
import type { Lock } from "src/types/Lock";

/** One version of an app, and what it says about each notification that it serves. */
export type Version = {
  served: AnyServed;
  /** By the name of the notification. */
  examples: { [name: string]: { data: Values; loaded?: Values }[] };
  /** What it really sent as a.one, if the examples do not say so. */
  sends?: Values[];
};

const simple = pong.serve({
  a: {
    one: pong.notification({ ...hello, data: {}, channels: { push: "now" } }),
  },
});

/** Every version writes the lock file, as if somebody had read the answer and said yes. */
export const checkVersions = async (
  versions: Version[],
  lock: Lock | null = null,
) => {
  const checked: CheckedLock[] = [];

  for (const { served, examples } of versions) {
    const features: { [feature: string]: Values } = {};

    for (const [name, list] of Object.entries(examples)) {
      const [feature = "", own = ""] = name.split(".");

      features[feature] = { ...features[feature], [own]: list };
    }

    checked.push(
      await checkLock(pretend<typeof simple>(served), {
        examples: pretend(features),
        lock: checked.at(-1)?.lock ?? lock,
      }),
    );
  }

  return checked;
};

/** The first version sends its examples of a.one, or what it has in `sends`. They wait until the last version runs. */
export const deploy = async (versions: Version[]) => {
  const options = {
    clock: new HeldClock(noon),
    people: { user: [bob], guest: [guest] },
    database: new MemoryDatabase(),
  };

  const worlds = versions.map(({ served }) =>
    startWorld(pretend<typeof simple>(served), options),
  );

  const [first] = worlds;
  const last = worlds.at(-1);
  const examples = versions[0]?.examples["a.one"];

  if (first === undefined || last === undefined || examples === undefined) {
    throw new Error("The first version has an example of a.one");
  }

  const sent = versions[0]?.sends ?? examples.map(({ data }) => data);

  for (const data of sent) {
    await first.notify.a.one(
      { to: bob, ...data },
      { tx: "none", at: new Date(noon.getTime() + 60 * 60_000) },
    );
  }

  await last.advance("1d");

  return [
    ...last.outbox.push.map(({ content }) => content.body),
    ...last.outbox.sms.map(({ content }) => content.text),
    ...last.outbox.email.map(({ content }) => content.subject),
  ];
};
