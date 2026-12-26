import type { Listed } from "src/development/preview/types/Listed";
import { getProblem } from "src/examples/getProblem";
import { listOccasions } from "src/examples/listOccasions";
import { renderOccasion } from "src/examples/renderOccasion";
import type { Occasion } from "src/examples/types/Occasion";
import type { Shot } from "src/examples/types/Shot";
import type { AppImplementation } from "src/types/internal/AppImplementation";
import type { PersonRecord } from "src/types/internal/PersonRecord";
import type { Showcase } from "src/types/internal/Showcase";

type Place = {
  name: string;
  channel: string;
  who: string;
  to: PersonRecord;
  now: number;
};

const toListed = (
  shot: Shot,
  place: Pick<Listed, "notification" | "channel" | "to">,
): Listed => {
  const { label, ...rest } = shot;
  const problem = getProblem(shot);

  if (rest.status === "failed" || problem !== null) {
    return { ...place, example: label, status: "broken", problem };
  }

  return { ...place, example: label, ...rest };
};

/** One person on one channel, with every example. */
const shootAll = async (
  app: AppImplementation,
  occasions: Occasion[],
  { who, ...place }: Place,
) => {
  const { name, channel, to } = place;
  const { id, locale } = to;
  const listed: Listed[] = [];

  for (const occasion of occasions) {
    const shot = await renderOccasion(app, occasion, place);

    listed.push(
      toListed(shot, { notification: name, channel, to: { who, id, locale } }),
    );
  }

  return listed;
};

/** Every notification on every channel, for every person and every example. */
export const listShots = async (
  app: AppImplementation,
  { examples, people }: Showcase,
): Promise<Listed[]> => {
  const shots: Listed[] = [];
  const now = Date.now();

  for (const [notification, { who, channels }] of app.notifications) {
    const occasions = await listOccasions(
      app,
      notification,
      examples.get(notification) ?? [],
    );

    const places = [...channels.keys()].flatMap((channel) =>
      (people.get(who) ?? []).map((to) => ({
        name: notification,
        channel,
        to,
        who,
        now,
      })),
    );

    for (const place of places) {
      shots.push(...(await shootAll(app, occasions, place)));
    }
  }

  return shots;
};
