import { z } from "zod";

const ADDRESS = "https://acme.example/pong";
const switches = z.record(z.string(), z.boolean());

const inbox = z.object({
  person: z.string(),
  items: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      sent: z.string(),
      seen: z.string().nullable(),
    }),
  ),
  unseen: z.object({ count: z.number() }),
  more: z.boolean(),
});

const settings = z.object({
  person: z.string(),
  all: switches,
  each: z.record(z.string(), z.record(z.string(), switches)),
});

/** The app on somebody's phone. Whose phone it is, only the server knows, so `respond` is told before. */
export const openApp = (respond: (request: Request) => Promise<Response>) => {
  const send = async (request: Request) => {
    const response = await respond(request);
    const body: unknown = JSON.parse(await response.text());

    return { status: response.status, body };
  };

  const get = (search: string) => send(new Request(`${ADDRESS}${search}`));

  const post = (body: unknown, type = "application/json") =>
    send(
      new Request(ADDRESS, {
        method: "POST",
        headers: { "content-type": type },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );

  const readSettings = async () =>
    settings.parse((await get("?show=settings")).body);

  return {
    get,
    post,
    readSettings,
    readInbox: async (page = "") =>
      inbox.parse((await get(`?show=inbox${page}`)).body),
    /** As the hooks do it: whoever changes something says whose it is. */
    change: async (change: object) => {
      const { person } = await readSettings();

      return post({ person, ...change });
    },
  };
};
