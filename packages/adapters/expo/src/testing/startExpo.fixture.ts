import type { Confirmation, Trouble } from "@priemskiyyy/pong";
import type { ExpoPushErrorReceipt, ExpoPushTicket } from "expo-server-sdk";
import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";
import { buffer } from "node:stream/consumers";
import { gunzipSync, zstdDecompressSync } from "node:zlib";
import { z } from "zod";

const Push = z.strictObject({
  to: z.string(),
  title: z.string(),
  body: z.string(),
  data: z.record(z.string(), z.unknown()).optional(),
  badge: z.number().int().optional(),
  sound: z.string().nullable().optional(),
  expiration: z.number().int(),
  priority: z.enum(["default", "normal", "high"]).optional(),
  interruptionLevel: z
    .enum(["active", "critical", "passive", "time-sensitive"])
    .optional(),
  collapseId: z.string().max(64).optional(),
  tag: z.string().optional(),
});

type Push = z.infer<typeof Push>;
type Reply = { status: number; body: unknown };
type Reason = NonNullable<ExpoPushErrorReceipt["details"]>["error"];

/** What the server does for one test. */
type World = { answer: (path: string, body: unknown) => Reply | null };

const worlds = new Map<string, World>();

const unpack = async (request: IncomingMessage): Promise<unknown> => {
  const body = await buffer(request);
  const encoding = request.headers["content-encoding"];

  if (encoding === "gzip") {
    return JSON.parse(`${gunzipSync(body)}`);
  }

  if (encoding === "zstd") {
    return JSON.parse(`${zstdDecompressSync(body)}`);
  }

  return JSON.parse(`${body}`);
};

const server = createServer((request, response) => {
  const { url = "", headers } = request;
  const world = worlds.get(`${headers.authorization}`);

  unpack(request)
    .then((body) => {
      const reply = world?.answer(url, body) ?? null;

      if (reply === null) {
        response.destroy();

        return;
      }

      response.writeHead(reply.status, { "content-type": "application/json" });
      response.end(
        typeof reply.body === "string"
          ? reply.body
          : JSON.stringify(reply.body),
      );
    })
    .catch((error: unknown) => {
      response.writeHead(500).end(`${error}`);
    });
});

await new Promise<void>((resolve) => {
  server.listen(0, "127.0.0.1", resolve);
});

// Nothing that a test forgot keeps the process alive.
server.unref();

const address = server.address();

if (address === null || typeof address === "string") {
  throw new Error("The server has no port");
}

// The SDK reads this when it is loaded, and has no other way to talk to somebody else.
process.env.EXPO_BASE_URL = `http://127.0.0.1:${address.port}`;

const { Expo } = await import("expo-server-sdk");

const fail = (status: number, code: string, details?: object): Reply => ({
  status,
  body: {
    errors: [
      { code, message: "Something with ExponentPushToken[ann]", details },
    ],
  },
});

const refuse = (error: Reason): ExpoPushErrorReceipt => ({
  status: "error",
  message: "Something with ExponentPushToken[ann]",
  details: { ...(error !== undefined && { error }) },
});

const REASONS = {
  "address-gone": "DeviceNotRegistered",
  complained: "ProviderError",
  unwanted: "ProviderError",
  refused: "MessageTooBig",
} satisfies { [status: string]: Reason };

const toReceipt = ({ status }: Confirmation) => {
  if (status === "delivered") {
    return { status: "ok" };
  }

  return refuse(REASONS[status]);
};

/** Answers over HTTP like the code and the README of the SDK say, so that the real SDK can talk to it. It is not Expo. Every test has one of its own. */
export const startExpo = () => {
  const token = `test-${worlds.size + 1}`;
  const requests: Push[][] = [];
  const asked: string[][] = [];
  const taken: (Push & { id: string })[] = [];

  const moods = new Map<
    string | undefined,
    "works" | Exclude<Trouble, "unwanted">
  >();

  const told = new Map<string | undefined, Confirmation>();
  const projects = new Map<string, string>();
  const tickets = new Map<string, ExpoPushTicket>();
  const replies: (Reply | null)[] = [];
  let count = 0;

  const takeOne = (push: Push): ExpoPushTicket => {
    const mood = moods.get(push.to);
    const ticket = tickets.get(push.to);

    if (ticket !== undefined) {
      return ticket;
    }

    if (mood === "refused") {
      return refuse("MessageTooBig");
    }

    if (mood === "address-gone") {
      return refuse("DeviceNotRegistered");
    }

    const id = `receipt-${taken.length + 1}`;

    taken.push({ ...push, id });

    return { status: "ok", id };
  };

  const send = (pushes: Push[]): Reply | null => {
    const mood = moods.get(undefined) ?? "works";

    requests.push(pushes);

    if (mood === "timeout") {
      return null;
    }

    if (mood === "busy") {
      return fail(429, "TOO_MANY_REQUESTS");
    }

    if (mood === "refused") {
      return fail(400, "VALIDATION_ERROR");
    }

    const phones = pushes.map(({ to }) => to);
    const getProject = (to: string) => projects.get(to) ?? "@acme/app";
    const mine = [...new Set(phones.map(getProject))];

    if (mine.length > 1) {
      const conflict = mine.map((project): [string, string[]] => [
        project,
        phones.filter((to) => getProject(to) === project),
      ]);

      return fail(
        400,
        "PUSH_TOO_MANY_EXPERIENCE_IDS",
        Object.fromEntries(conflict),
      );
    }

    const data = pushes.map(takeOne);

    if (mood === "crash-after-submit") {
      return null;
    }

    return { status: 200, body: { data } };
  };

  const tellReceipts = (ids: string[]): Reply => {
    asked.push(ids);

    const known = taken.flatMap(({ id, to }): [string, unknown][] => {
      const confirmation = told.get(to);

      if (confirmation === undefined || !ids.includes(id)) {
        return [];
      }

      return [[id, toReceipt(confirmation)]];
    });

    return { status: 200, body: { data: Object.fromEntries<unknown>(known) } };
  };

  const answer = (path: string, body: unknown) => {
    const [reply] = replies.splice(0, 1);

    if (path.endsWith("/getReceipts")) {
      const { ids } = z.object({ ids: z.array(z.string()) }).parse(body);

      return reply ?? tellReceipts(ids);
    }

    const pushes = z.array(Push).max(100).parse(body);

    if (reply !== undefined) {
      requests.push(pushes);

      return reply;
    }

    return send(pushes);
  };

  worlds.set(`Bearer ${token}`, { answer });

  const sdk = new Expo({ accessToken: token, retryMinTimeout: 1 });

  return {
    /** The real SDK. It counts how often somebody asks it to send something, because it asks the server again by itself. */
    client: () => ({
      sendPushNotificationsAsync: (
        ...message: Parameters<typeof sdk.sendPushNotificationsAsync>
      ) => {
        count += 1;

        return sdk.sendPushNotificationsAsync(...message);
      },
      getPushNotificationReceiptsAsync: (ids: string[]) =>
        sdk.getPushNotificationReceiptsAsync(ids),
    }),
    countCalls: () => count,
    /** The pushes of each request that arrived. */
    requests,
    /** Which receipts each request asked for. */
    asked,
    taken,
    behave: (how: "works" | Exclude<Trouble, "unwanted">, to?: string) => {
      moods.set(to, how);
    },
    /** What it says from now on when somebody asks for the receipts of this phone. */
    tell: (confirmation: Confirmation, to?: string) => {
      told.set(to, confirmation);
    },
    /** The ticket for everything that goes to this phone. */
    giveTicket: (to: string, ticket: ExpoPushTicket) => {
      tickets.set(to, ticket);
    },
    /** This phone belongs to another project than the others. */
    moveTo: (project: string, to: string) => {
      projects.set(to, project);
    },
    /** Says this to the next requests, one after the other. `null` breaks the connection. */
    replyWith: (...next: (Reply | null)[]) => {
      replies.push(...next);
    },
  };
};
