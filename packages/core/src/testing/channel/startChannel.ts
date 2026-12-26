import { HeldClock } from "src/engine/time/HeldClock";
import type { ChannelHarness } from "src/testing/channel/ChannelHarness";
import { EMPTY } from "src/testing/channel/EMPTY";
import { withoutPace } from "src/testing/channel/withoutPace";
import { startWorld } from "src/testing/startWorld";
import type { Outcome } from "src/types/Outcome";
import { memory } from "src/utils/memory";
import { pages } from "src/utils/pages";
import { plugin } from "src/utils/plugin";
import { Pong } from "src/utils/Pong";

type Somebody = {
  id: string;
  locale: string;
  zone: string;
  addresses: { tested: unknown };
};

type Greeting = "hello" | "welcome";

const START = new Date("2026-01-01T12:00:00Z");

/** A small app with one channel, and the engine that really calls it. The clock stands still until a test moves it. */
export const startChannel = ({
  channel,
  addresses,
}: Pick<ChannelHarness, "channel" | "addresses">) => {
  const errors: unknown[] = [];

  const opens = pages(
    { home: { schema: EMPTY } },
    { home: () => "https://example.com/" },
  );

  const app = new Pong({
    store: memory(),
    channels: { tested: withoutPace(channel) },
    people: { person: async (_: string[]): Promise<Somebody[]> => [] },
    plugins: [
      plugin({
        name: "listening",
        after: (event) => {
          if (event.type === "threw") {
            errors.push(event.error);
          }
        },
      }),
    ],
    mode: "live",
  });

  const greet = (greeting: string) =>
    app.notification({
      kind: "activity",
      to: "person",
      access: "everyone",
      data: {},
      channels: { tested: "now" },
      expires: "3d",
      content: ({ to }) => ({
        title: `${greeting} ${to.id}`,
        text: `This ${greeting} is for ${to.id}`,
        opens: opens.home({}),
      }),
    });

  const everybody = addresses.map((address, index): Somebody => ({
    id: `number-${index + 1}`,
    locale: "en",
    zone: "UTC",
    addresses: { tested: address },
  }));

  const everywhere = {
    id: "everywhere",
    locale: "en",
    zone: "UTC",
    addresses: { tested: addresses },
  };

  const { notify, advance } = startWorld(
    app.serve({ test: { hello: greet("Hello"), welcome: greet("Welcome") } }),
    {
      clock: new HeldClock(START),
      people: { person: [...everybody, everywhere] },
      isLive: true,
    },
  );

  return {
    advance,
    /** Who gets what, and where. */
    everybody: everybody.map(({ id, addresses }) => ({
      id,
      address: addresses.tested,
      title: `Hello ${id}`,
      text: `This Hello is for ${id}`,
    })),
    /** Somebody with all of these addresses, such as a person with three phones. */
    everywhere: everywhere.id,
    /** Nobody gets the same greeting twice, so a second message is another one. */
    send: async (id: string, greeting: Greeting = "hello") => {
      await notify.test[greeting]({ to: { id } }, { tx: "none" });
    },
    explain: async (
      id: string,
      greeting: Greeting = "hello",
    ): Promise<Outcome<string> | null> => {
      const [found] = await notify.test[greeting].explain({ to: { id } });

      return found?.channels.tested.at(-1)?.outcome ?? null;
    },
    /** What the channel threw. That is mostly the reason why something else is wrong. */
    errors,
  };
};
