import { channel } from "src/index";
import type { UserId } from "src/sample/ids/UserId";
import type { Outgoing } from "src/types/Outgoing";
import { z } from "zod";

/** A channel that really calls its `send`, and people who are reached at their own id. */
export const createPost = () => {
  const received: Outgoing<string, { title: string }>[] = [];

  const post = channel({
    address: z.string(),
    content: ({ title }) => ({ title }),
    send: async (message) => {
      received.push(message);

      return { status: "submitted" };
    },
  });

  return { post, received };
};

export const toPostUser = (id: UserId) => ({
  id,
  locale: "en",
  zone: "UTC",
  addresses: { post: `${id}` },
});

export const postPeople = {
  user: async (ids: UserId[]) => ids.map(toPostUser),
};
