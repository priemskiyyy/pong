import type { TestedChannel } from "src/testing/channel/TestedChannel";

/** Shorter ones can be part of any sentence. */
const SHORTEST = 5;

/** Every text in an address, such as the token of a phone. */
const listTexts = (address: unknown): string[] => {
  if (typeof address === "string") {
    return [address];
  }

  if (typeof address !== "object" || address === null) {
    return [];
  }

  return Object.values<unknown>({ ...address }).flatMap(listTexts);
};

/** A log prints an error together with what caused it. */
const describe = (error: unknown): string => {
  if (error instanceof Error && error.cause !== undefined) {
    return `${error}, caused by ${describe(error.cause)}`;
  }

  return `${error}`;
};

/** What a channel throws ends up in a log, so it may not say who gets what. */
export const expectPrivate = ({ world }: Pick<TestedChannel, "world">) => {
  const thrown = world.errors.map(describe).join("\n");

  const found = world.everybody
    .flatMap(({ address, title, text }) => [title, text, ...listTexts(address)])
    .find((word) => word.length >= SHORTEST && thrown.includes(word));

  if (found !== undefined) {
    throw new Error(
      `What the channel throws ends up in a log, and it contains "${found}"\nreceived ${thrown}`,
    );
  }
};
