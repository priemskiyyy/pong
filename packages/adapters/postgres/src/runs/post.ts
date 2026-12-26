import type { Answer } from "@priemskiyyy/pong";
import { readStatus } from "src/runs/readStatus";

type Message = {
  key: string;
  content: { title: string };
  signal: AbortSignal;
};

/** Hands a message to the provider of a run. */
export const post = async (
  url: string,
  { key, content, signal }: Message,
): Promise<Answer> => {
  const { status } = await fetch(url, {
    method: "POST",
    headers: { "idempotency-key": key },
    body: content.title,
    signal,
  });

  return readStatus(status);
};
