import type { Trouble } from "@priemskiyyy/pong";
import { WebClient } from "@slack/web-api";
import type { WebClientOptions } from "@slack/web-api";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import type { SlackSettings } from "src/types/SlackSettings";
import { z } from "zod";

/** The arguments that these tests may send. Another one is a mistake of the adapter. */
const Post = z.strictObject({
  channel: z.string().min(1),
  text: z.string(),
  blocks: z
    .string()
    .transform((blocks): unknown => JSON.parse(blocks))
    .optional(),
});

type Post = z.infer<typeof Post>;

type Reply = {
  status: number;
  body: string;
  headers?: { [name: string]: string };
};

/** Slack says 200 to everything that it read. */
const say = (answer: object): Reply => ({
  status: 200,
  body: JSON.stringify(answer),
  headers: { "content-type": "application/json; charset=utf-8" },
});

const TOKEN = "xoxb-test";

/** Answers over HTTP like the code of the SDK says, so that the real SDK can talk to it. It is not Slack. */
export const startSlack = async () => {
  const posted: (Post & { id: string })[] = [];

  const moods = new Map<
    string | undefined,
    "works" | Exclude<Trouble, "unwanted">
  >();

  const replies: (Reply | null)[] = [];
  let count = 0;

  const take = (post: Post) => {
    // People have a channel for direct messages, and its id is another one.
    const channel = post.channel.replace(/^U/, "D");
    const ts = `${1_772_449_200 + posted.length}.000100`;

    posted.push({ ...post, id: ts });

    return say({ ok: true, channel, ts, message: { text: post.text } });
  };

  const answer = (post: Post): Reply | null => {
    const mood = moods.get(post.channel) ?? moods.get(undefined) ?? "works";
    const [reply] = replies.splice(0, 1);

    if (reply !== undefined) {
      return reply;
    }

    if (mood === "timeout") {
      return null;
    }

    if (mood === "busy") {
      return { status: 429, body: "", headers: { "retry-after": "30" } };
    }

    if (mood === "refused") {
      return say({ ok: false, error: "msg_blocks_too_long" });
    }

    if (mood === "address-gone") {
      return say({ ok: false, error: "channel_not_found" });
    }

    const taken = take(post);

    if (mood === "crash-after-submit") {
      return null;
    }

    return taken;
  };

  const server = createServer((request, response) => {
    text(request)
      .then((body) => {
        count += 1;

        if (request.url !== "/api/chat.postMessage") {
          response.writeHead(404).end();

          return;
        }

        const reply = answer(
          Post.parse(Object.fromEntries(new URLSearchParams(body))),
        );

        if (reply === null) {
          response.destroy();

          return;
        }

        response.writeHead(reply.status, reply.headers);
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

  const slackApiUrl = `http://127.0.0.1:${address.port}/api/`;

  return {
    /** The real SDK, with whatever a test wants to be different. */
    client: (settings: SlackSettings, options: WebClientOptions = {}) =>
      new WebClient(TOKEN, { ...settings, slackApiUrl, ...options }),
    url: slackApiUrl,
    posted,
    countRequests: () => count,
    behave: (how: "works" | Exclude<Trouble, "unwanted">, channel?: string) => {
      moods.set(channel, how);
    },
    /** Says this to the next requests, one after the other. `null` breaks the connection. */
    replyWith: (...next: (Reply | null)[]) => {
      replies.push(...next);
    },
    /** Refuses the next request with this word. */
    refuseWith: (error: string) => {
      replies.push(say({ ok: false, error }));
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
