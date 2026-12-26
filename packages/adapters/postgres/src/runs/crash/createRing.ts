import type { Confirmation } from "@priemskiyyy/pong";
import { post } from "src/runs/post";

type Message = Parameters<typeof post>[1] & { address: string };
type Receipt = { id: string; confirmation: Confirmation | null };

const readReceipt = (id: string, status = ""): Receipt[] => {
  if (status === "200") {
    return [{ id, confirmation: { status: "delivered" } }];
  }

  if (status === "410") {
    return [{ id, confirmation: { status: "address-gone" } }];
  }

  if (status === "204") {
    return [{ id, confirmation: null }];
  }

  return [];
};

/** The provider of phones. Everybody has two, and it takes a push at once and says later what became of it. */
export const createRing = (url: string) => ({
  send: async (message: Message) => {
    const answer = await post(`${url}/${message.address}`, message);

    if (answer.status !== "submitted") {
      return answer;
    }

    return { ...answer, id: `${message.address} ${message.content.title}` };
  },
  check: async (messages: { id: string }[]) => {
    const ids = messages.map(({ id }) => id);

    const response = await fetch(`${url}/receipts`, {
      method: "POST",
      body: ids.join("\n"),
    });

    if (response.status !== 200) {
      throw new Error(`The provider answered ${response.status}`);
    }

    const statuses = (await response.text()).split(" ");

    return ids.flatMap((id, index) => readReceipt(id, statuses[index]));
  },
});
