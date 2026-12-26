import type { Confirmation } from "src/types/Confirmation";
import type { Trouble } from "src/types/Trouble";

type Message = { to: string; text: string };

export type Said =
  | { type: "taken"; id: string }
  | { type: "refused" }
  | { type: "gone" }
  | { type: "busy" };

/** A provider that knows keys, as most of them do: the same request gets the same answer, and nothing arrives twice. */
export const createProvider = () => {
  const taken: { id: string; address: string; text: string }[] = [];
  const told = new Map<string | undefined, Confirmation>();
  const answers = new Map<string, Said[]>();

  const moods = new Map<
    string | undefined,
    "works" | Exclude<Trouble, "unwanted">
  >();

  let requests = 0;

  const getMood = (to?: string) =>
    moods.get(to) ?? moods.get(undefined) ?? "works";

  const takeOne = ({ to, text }: Message): Said => {
    const mood = getMood(to);

    if (mood === "refused") {
      return { type: "refused" };
    }

    if (mood === "address-gone") {
      return { type: "gone" };
    }

    const id = `id ${taken.length + 1}`;

    taken.push({ id, address: to, text });

    return { type: "taken", id };
  };

  return {
    /** Without a key, everything arrives each time. */
    post: async (messages: Message[], key?: string): Promise<Said[]> => {
      requests += 1;

      const mood = getMood();

      if (mood === "busy") {
        return messages.map(() => ({ type: "busy" }));
      }

      if (mood === "timeout") {
        throw new Error("The connection broke");
      }

      const said =
        (key === undefined ? undefined : answers.get(key)) ??
        messages.map(takeOne);

      if (key !== undefined) {
        answers.set(key, said);
      }

      if (mood === "crash-after-submit") {
        throw new Error("The connection broke");
      }

      return said;
    },
    behave: (how: "works" | Exclude<Trouble, "unwanted">, address?: string) => {
      moods.set(address, how);
    },
    tell: (confirmation: Confirmation, address?: string) => {
      told.set(address, confirmation);
    },
    /** What it knows by now about the messages with these ids. */
    listReceipts: async (messages: { id: string }[]) =>
      taken.flatMap(({ id, address }) => {
        const confirmation = told.get(address);

        if (
          confirmation === undefined ||
          !messages.some((message) => message.id === id)
        ) {
          return [];
        }

        return [{ id, confirmation }];
      }),
    listTaken: () => taken,
    countRequests: () => requests,
  };
};
