import { getProblem } from "src/examples/getProblem";
import { listOccasions } from "src/examples/listOccasions";
import { openVault } from "src/examples/openVault";
import { readShowcase } from "src/examples/readShowcase";
import { renderOccasion } from "src/examples/renderOccasion";
import type { Shot } from "src/examples/types/Shot";
import type { ExamplesOf } from "src/types/ExamplesOf";
import type { AnyServed } from "src/types/internal/AnyServed";
import type { AudienceOf } from "src/types/internal/AudienceOf";
import type { GivenShowcase } from "src/types/internal/GivenShowcase";

type Register = (name: string, run: () => Promise<void>) => void;

const check = (shot: Shot) => {
  const problem = getProblem(shot);

  if (problem === null) {
    return;
  }

  if (shot.status === "failed") {
    throw new Error(`${shot.label}: ${problem}`, { cause: shot.error });
  }

  throw new Error(`${shot.label}: ${problem}: ${JSON.stringify(shot.content)}`);
};

/**
 * One test for each notification, channel and person: the words are written as the worker would write them, and none of them says "undefined". Nothing is loaded and nothing is sent. It brings no test framework: hand it yours.
 *
 * @example
 * ```ts
 * testNotifications(served, { test, examples, people: { user: [bob, olena] } });
 * ```
 */
export function testNotifications<App extends AnyServed>(
  served: App,
  options: {
    test: Register;
    examples: ExamplesOf<App>;
    /** Give one for each language that you write in. */
    people: AudienceOf<App>;
  },
): void;

export function testNotifications(
  served: AnyServed,
  { test, ...given }: { test: Register } & GivenShowcase,
) {
  const app = openVault(served["~pong"].implementation);
  const { examples, people } = readShowcase(app, given);

  for (const [name, { who, channels }] of app.notifications) {
    for (const channel of channels.keys()) {
      for (const to of people.get(who) ?? []) {
        const person = `${who} ${JSON.stringify(to.id)}`;

        test(`${name} by ${channel} for ${person} in ${to.locale}`, async () => {
          const occasions = await listOccasions(
            app,
            name,
            examples.get(name) ?? [],
          );

          for (const occasion of occasions) {
            check(
              await renderOccasion(app, occasion, {
                name,
                channel,
                to,
                now: Date.now(),
              }),
            );
          }
        });
      }
    }
  }
}
