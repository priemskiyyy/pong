import { toJson } from "src/engine/values/toJson";
import { toStableJson } from "src/engine/values/toStableJson";

type Read = (ids: unknown[]) => unknown;

/** Nothing changes while a plan is made, however many days pass in it. So the database of the app is asked once for each person. */
export const askOnce = (read: Read): Read => {
  const known = new Map<string, unknown>();

  return (ids) => {
    const key = toStableJson(toJson(ids));
    const answer = known.get(key) ?? read(ids);

    known.set(key, answer);

    return answer;
  };
};
