import { isRecord } from "src/remote/isRecord";
import type { Switches } from "src/types/internal/Switches";

const isChannels = (value: unknown): value is { [channel: string]: boolean } =>
  isRecord(value) &&
  Object.values(value).every((isOn) => typeof isOn === "boolean");

const isFeature = (
  value: unknown,
): value is { [name: string]: { [channel: string]: boolean } } =>
  isRecord(value) && Object.values(value).every(isChannels);

const isEach = (value: unknown): value is Switches["settings"]["each"] =>
  isRecord(value) && Object.values(value).every(isFeature);

/** `null` if these are not the switches of anybody. */
export const readSwitches = (value: unknown): Switches | null => {
  if (
    !isRecord(value) ||
    typeof value.person !== "string" ||
    !isChannels(value.all) ||
    !isEach(value.each)
  ) {
    return null;
  }

  const { person, all, each } = value;

  return { person, settings: { all, each } };
};
