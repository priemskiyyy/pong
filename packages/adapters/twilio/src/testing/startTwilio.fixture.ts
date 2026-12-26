import type { Trouble } from "@priemskiyyy/pong";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import twilio from "twilio";
import type RequestClient from "twilio/lib/base/RequestClient";
import { z } from "zod";

/** The fields that these tests may send. Another one is a mistake of the adapter. */
const Sms = z.strictObject({
  To: z.string(),
  Body: z.string().min(1),
  ValidityPeriod: z.coerce.number().int().min(1).max(36_000),
  From: z.string().optional(),
  MessagingServiceSid: z.string().optional(),
  StatusCallback: z.string().optional(),
});

type Sms = z.infer<typeof Sms>;
type Reply = { status: number; body: string };

/** The words of a real one name the number, and nobody may read that in a log. */
const fail = (status: number, code: number): Reply => ({
  status,
  body: JSON.stringify({
    code,
    message: "Something with +15551234567",
    more_info: `https://www.twilio.com/docs/errors/${code}`,
    status,
  }),
});

const ACCOUNT = "AC00000000000000000000000000000000";
const API = "https://api.twilio.com";

/** Answers over HTTP like the code of the SDK says, so that the real SDK can talk to it. It is not Twilio. */
export const startTwilio = async () => {
  const taken: (Sms & { id: string })[] = [];
  const moods = new Map<string | undefined, "works" | Trouble>();
  const replies: (Reply | null)[] = [];
  let count = 0;

  const answer = (sms: Sms): Reply | null => {
    const mood = moods.get(sms.To) ?? moods.get(undefined) ?? "works";
    const [reply] = replies.splice(0, 1);

    if (reply !== undefined) {
      return reply;
    }

    if (mood === "timeout") {
      return null;
    }

    if (mood === "busy") {
      return fail(429, 20429);
    }

    if (mood === "refused") {
      return fail(400, 21617);
    }

    if (mood === "unwanted") {
      return fail(400, 21610);
    }

    if (mood === "address-gone") {
      return fail(400, 21211);
    }

    const id = `SM${`${taken.length + 1}`.padStart(32, "0")}`;

    taken.push({ ...sms, id });

    if (mood === "crash-after-submit") {
      return null;
    }

    return {
      status: 201,
      body: JSON.stringify({ sid: id, status: "queued", error_code: null }),
    };
  };

  const server = createServer((request, response) => {
    text(request)
      .then((body) => {
        count += 1;

        if (request.url !== `/2010-04-01/Accounts/${ACCOUNT}/Messages.json`) {
          response.writeHead(404).end();

          return;
        }

        const reply = answer(
          Sms.parse(Object.fromEntries(new URLSearchParams(body))),
        );

        if (reply === null) {
          response.destroy();

          return;
        }

        response.writeHead(reply.status, {
          "content-type": "application/json",
        });

        response.end(reply.body);
      })
      .catch((error: unknown) => {
        response.writeHead(500).end(`${error}`);
      });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();

  if (address === null || typeof address === "string") {
    throw new Error("The server has no port");
  }

  const url = `http://127.0.0.1:${address.port}`;

  /** The SDK knows only one address, so this puts another one in its place. */
  class Client extends twilio.RequestClient {
    override request<Body>(options: RequestClient.RequestOptions<Body>) {
      return super.request<Body>({
        ...options,
        uri: options.uri.replace(API, url),
      });
    }
  }

  return {
    /** The real SDK. */
    client: () =>
      new twilio.Twilio(ACCOUNT, "token", { httpClient: new Client() }),
    taken,
    countRequests: () => count,
    behave: (how: "works" | Trouble, to?: string) => {
      moods.set(to, how);
    },
    /** Says this to the next requests, one after the other. `null` breaks the connection. */
    replyWith: (...next: (Reply | null)[]) => {
      replies.push(...next);
    },
    /** Refuses the next request with this status and this code. */
    refuseWith: (status: number, code: number) => {
      replies.push(fail(status, code));
    },
    close: async () => {
      server.closeAllConnections();

      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    },
  };
};
