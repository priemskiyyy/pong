import type { Trouble } from "@priemskiyyy/pong";
import { createServer } from "node:http";
import type { IncomingMessage } from "node:http";
import { z } from "zod";

const Email = z.object({
  from: z.string(),
  to: z.string(),
  subject: z.string(),
  html: z.string(),
  text: z.string(),
  reply_to: z.string().optional(),
  cc: z.array(z.string()).optional(),
  headers: z.record(z.string(), z.string()).optional(),
  tags: z
    .array(
      z.object({
        name: z.string().regex(/^[\w-]{1,256}$/),
        value: z.string().regex(/^[\w-]{1,256}$/),
      }),
    )
    .optional(),
  attachments: z
    .array(z.object({ filename: z.string(), content: z.base64() }))
    .optional(),
});

type Email = z.infer<typeof Email>;
type Reply = {
  status: number;
  body: unknown;
  headers?: { [name: string]: string };
};

const refuse = (
  status: number,
  name: string,
  message = "Something with ann@example.com",
): Reply => ({ status, body: { statusCode: status, name, message } });

const readJson = async (request: IncomingMessage): Promise<unknown> => {
  const chunks: AsyncIterable<unknown> = request.setEncoding("utf8");
  let text = "";

  for await (const chunk of chunks) {
    text += `${chunk}`;
  }

  return JSON.parse(text);
};

/** Answers like the documentation of Resend says, over HTTP, so that the real SDK can talk to it. It is not Resend. */
export const startResend = async () => {
  const requests: {
    path: string;
    key: string | null;
    emails: Email[];
  }[] = [];

  const taken: Email[] = [];
  const known = new Map<string, { body: string; reply: Reply }>();

  const moods = new Map<
    string | undefined,
    "works" | Exclude<Trouble, "unwanted">
  >();

  let next: (Reply & { path?: string }) | null = null;
  let isVerified = true;

  const isRefused = ({ to, attachments = [] }: Email, isTogether: boolean) =>
    moods.get(to) === "refused" || (isTogether && attachments.length > 0);

  const take = (email: Email) => {
    taken.push(email);

    return { id: `email-${taken.length}` };
  };

  const answerOne = (email: Email): Reply => {
    if (isRefused(email, false)) {
      return refuse(422, "validation_error");
    }

    return { status: 200, body: take(email) };
  };

  const answerMany = (emails: Email[], isPermissive: boolean): Reply => {
    const errors = emails.flatMap((email, index) => {
      if (isRefused(email, true)) {
        return [{ index, message: "Invalid `to` field." }];
      }

      if (!isVerified) {
        return [{ index, message: "The domain acme.com is not verified." }];
      }

      return [];
    });

    if (errors.length > 0 && !isPermissive) {
      return refuse(422, "validation_error");
    }

    const refused = new Set(errors.map(({ index }) => index));

    const data = emails.flatMap((email, index) => {
      if (refused.has(index)) {
        return [];
      }

      return [take(email)];
    });

    return { status: 200, body: { data, errors } };
  };

  const answer = ({
    path,
    key,
    body,
    isPermissive,
  }: {
    path: string;
    key: string | null;
    body: unknown;
    isPermissive: boolean;
  }): Reply | null => {
    const everybody = moods.get(undefined) ?? "works";
    const one = moods.get(Email.safeParse(body).data?.to) ?? "works";
    const mood = everybody === "works" ? one : everybody;

    if (mood === "timeout") {
      return null;
    }

    if (mood === "busy") {
      return {
        ...refuse(429, "rate_limit_exceeded"),
        headers: { "retry-after": "2" },
      };
    }

    if (mood === "refused") {
      return refuse(422, "validation_error");
    }

    // It remembers this for a batch, and not for a single email.
    if (!isVerified && !Array.isArray(body)) {
      return refuse(
        403,
        "validation_error",
        "The acme.com domain is not verified.",
      );
    }

    const text = JSON.stringify(body);
    // Without a key, nobody can know that it is the same one again.
    const old = key === null ? undefined : known.get(`${path} ${key}`);

    if (old !== undefined && old.body !== text) {
      return refuse(409, "invalid_idempotent_request");
    }

    const reply =
      old?.reply ??
      (Array.isArray(body)
        ? answerMany(z.array(Email).max(100).parse(body), isPermissive)
        : answerOne(Email.parse(body)));

    if (key !== null) {
      known.set(`${path} ${key}`, { body: text, reply });
    }

    if (mood === "crash-after-submit") {
      return null;
    }

    return reply;
  };

  const server = createServer((request, response) => {
    const { url = "", headers } = request;
    const key = headers["idempotency-key"]?.toString() ?? null;
    const isPermissive = headers["x-batch-validation"] === "permissive";

    readJson(request)
      .then(async (body) => {
        requests.push({
          path: url,
          key,
          emails: z.array(Email).parse([body].flat()),
        });

        const isNext = next !== null && (next.path ?? url) === url;

        const reply = isNext
          ? next
          : answer({ path: url, key, body, isPermissive });

        if (reply === null) {
          response.destroy();

          return;
        }

        response.writeHead(reply.status, {
          "content-type": "application/json",
          ...reply.headers,
        });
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

  const address = server.address();

  if (address === null || typeof address === "string") {
    throw new Error("The server has no port");
  }

  return {
    url: `http://127.0.0.1:${address.port}`,
    requests,
    taken,
    behave: (how: "works" | Exclude<Trouble, "unwanted">, to?: string) => {
      moods.set(to, how);
    },
    /** Says exactly this from now on, to everything or only to what goes to one path. */
    reply: (reply: typeof next) => {
      next = reply;
    },
    /** Whether somebody has set up the domain of the sender. */
    verify: (is: boolean) => {
      isVerified = is;
    },
    close: async () => {
      server.closeAllConnections();

      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    },
  };
};
