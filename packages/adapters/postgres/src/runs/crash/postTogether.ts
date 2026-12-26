import type { Answer } from "@priemskiyyy/pong";
import { readStatus } from "src/runs/readStatus";

type Batch = {
  key: string;
  messages: { content: { title: string } }[];
  signal: AbortSignal;
};

/** The connection can break for one of them only. */
const readOne = (status: string): Answer | Error => {
  if (status === "500") {
    return new Error("Nobody knows about this one");
  }

  return readStatus(Number.parseInt(status, 10));
};

/** Hands a batch to the provider of a run. */
export const postTogether = async (
  url: string,
  { key, messages, signal }: Batch,
): Promise<(Answer | Error)[]> => {
  const things = messages.map(({ content }) => content.title);

  const response = await fetch(url, {
    method: "POST",
    headers: { "idempotency-key": key },
    body: things.join("\n"),
    signal,
  });

  if (response.status !== 200) {
    return messages.map(() => readStatus(response.status));
  }

  const statuses = await response.text();

  return statuses.split(" ").map(readOne);
};
