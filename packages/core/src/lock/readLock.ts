import { refuse } from "src/engine/setup/refuse";
import { isRecord } from "src/engine/values/isRecord";
import { toJson } from "src/engine/values/toJson";
import type { LockedExample } from "src/types/internal/LockedExample";
import type { LockedNotification } from "src/types/internal/LockedNotification";
import type { Kind } from "src/types/Kind";
import type { Lock } from "src/types/Lock";

const KINDS: Kind[] = ["urgent", "activity", "news"];

const complain = (what: string) =>
  refuse(`The lock file cannot be read: ${what}. Take it back from git`);

const readTexts = (value: unknown, place: string) => {
  if (!Array.isArray(value)) {
    return complain(`${place} is no list`);
  }

  return value.map((text: unknown) => {
    if (typeof text !== "string") {
      return complain(`${place} is no list of texts`);
    }

    return text;
  });
};

const readExample = (value: unknown, place: string): LockedExample => {
  if (!isRecord(value) || !isRecord(value.data)) {
    return complain(`an example of ${place} has no data`);
  }

  return {
    data: Object.fromEntries(
      Object.entries(value.data).map(([field, one]) => [field, toJson(one)]),
    ),
    secrets: readTexts(value.secrets, `secrets of ${place}`),
  };
};

const readNotification = (value: unknown, name: string): LockedNotification => {
  if (!isRecord(value) || typeof value.to !== "string") {
    return complain(`${name} does not say who gets it`);
  }

  const kind = KINDS.find((one) => one === value.kind);

  if (kind === undefined) {
    return complain(`${name} has no kind`);
  }

  if (!Array.isArray(value.examples)) {
    return complain(`${name} has no examples`);
  }

  return {
    kind,
    to: value.to,
    channels: readTexts(value.channels, `channels of ${name}`),
    formerly: readTexts(value.formerly, `formerly of ${name}`),
    examples: value.examples.map((one: unknown) => readExample(one, name)),
  };
};

/** The file as it was read. `null` or `undefined` if there is none yet. */
export const readLock = (value: unknown): Lock => {
  if (value === null || value === undefined) {
    return { version: 1, notifications: {} };
  }

  if (!isRecord(value)) {
    return complain("it has no notifications");
  }

  // Before anything else, because nobody knows what a newer file looks like.
  if (typeof value.version === "number" && value.version > 1) {
    return refuse("The lock file is from a newer version of Pong. Update Pong");
  }

  if (value.version !== 1) {
    return complain("it has no version");
  }

  if (!isRecord(value.notifications)) {
    return complain("it has no notifications");
  }

  return {
    version: 1,
    notifications: Object.fromEntries(
      Object.entries(value.notifications).map(([name, one]) => [
        name,
        readNotification(one, name),
      ]),
    ),
  };
};
