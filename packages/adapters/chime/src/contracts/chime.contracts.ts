import { notification } from "@priemskiyyy/chime/protocol";
import { link, memory, pages, Pong } from "@priemskiyyy/pong";
import type { DeadAddress } from "@priemskiyyy/pong";
import { Expo } from "expo-server-sdk";
import { chime } from "src/index";
import { expectTypeOf } from "vitest";
import { z } from "zod";

const client = () => new Expo();
const channels = { push: chime({ client }) };

/** The schema of a real Chime, with a button that only the app knows. */
const schema = {
  room: notification({
    schema: z.object({ id: z.string() }),
    actions: { open: { title: "Open", execution: "foreground" } },
  }),
};

const app = pages(schema, { room: ({ id }) => `/rooms/${id}` });

const pong = new Pong({
  store: memory(),
  channels,
  people: {
    user: async (ids: string[]) =>
      ids.map((id) => ({
        id,
        locale: "en",
        zone: "UTC",
        addresses: { push: [{ token: "ExponentPushToken[abc]" }] },
        gone: async ({ address }: DeadAddress<typeof channels>) => {
          expectTypeOf(address).toEqualTypeOf<{ token: string }>();
        },
      })),
  },
  plugins: [],
  mode: "live",
});

const words = { title: "", text: "" };

/** Which page a push opens. */
export const verifyPages = () => {
  pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: { room: z.object({ id: z.string(), name: z.string() }) },
    channels: {
      push: {
        content: ({ room }) => ({ title: room.name, body: "", badge: 1 }),
      },
    },
    // The whole room is fine. Only its id leaves.
    content: ({ room }) => ({ ...words, opens: app.room(room) }),
  });

  pong.notification({
    kind: "activity",
    to: "user",
    access: "everyone",
    data: {},
    channels: { push: "now" },
    // @ts-expect-error the app opens pages, and knows nothing of a link
    content: () => ({ ...words, opens: link("https://a.example") }),
  });

  // @ts-expect-error the page needs to know which room
  app.room({});

  // @ts-expect-error there is no such page
  app.rooms({ id: "r1" });
};

/** What `chime()` needs. */
export const verifyOptions = () => {
  chime({ client, rate: "6/s" });

  // @ts-expect-error nobody could send it
  chime({});

  // @ts-expect-error a client of somebody else
  chime({ client: () => ({ send: async () => ({}) }) });
};
