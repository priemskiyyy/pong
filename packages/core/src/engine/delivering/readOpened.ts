import { handsOnMore } from "src/engine/delivering/handsOnMore";
import { pickTaken } from "src/engine/delivering/pickTaken";
import { isList } from "src/engine/values/isList";
import { isRecord } from "src/engine/values/isRecord";
import { toJson } from "src/engine/values/toJson";
import { validate } from "src/engine/values/validate";
import type { Opened } from "src/types/Opened";
import type { StandardSchema } from "src/types/StandardSchema";

const isPage = (
  opens: unknown,
): opens is { type: string; data: object; schema: StandardSchema } =>
  isRecord(opens) &&
  typeof opens.type === "string" &&
  isRecord(opens.data) &&
  opens.schema !== undefined;

const listFields = (value: unknown, path = ""): string[] => {
  if (!isRecord(value) && !isList(value)) {
    return [path];
  }

  const inside = Object.entries(value).flatMap(([key, inner]) => {
    if (inner === undefined) {
      return [];
    }

    return listFields(inner, `${path}/${key}`);
  });

  return [path, ...inside];
};

/** The page that a message opens, as the phone gets it. Somebody hands over a whole room, and its members have no business in a push: only what the schema of the page takes leaves the server. */
export const readOpened = async (
  name: string,
  opens: unknown,
): Promise<Opened> => {
  if (!isPage(opens)) {
    throw new TypeError(
      `content of ${name} opens a link, and one of its channels can only open a page from pages()`,
    );
  }

  const { type, schema } = opens;
  const answer = schema["~standard"].validate(opens.data);

  if (answer instanceof Promise) {
    await answer;

    throw new TypeError(
      `The page "${type}" takes its time to check its data, and a phone has to open it at once. Use a schema without async checks`,
    );
  }

  const taken = await validate(schema, opens.data);

  if (taken.status === "invalid") {
    throw new TypeError(
      `The page "${type}" does not take what ${name} gives it: ${taken.message}`,
    );
  }

  const data = toJson(pickTaken(opens.data, taken.value));
  const arrived = await validate(schema, data);

  if (
    arrived.status === "invalid" ||
    listFields(arrived.value).join() !== listFields(taken.value).join()
  ) {
    throw new TypeError(
      `The page "${type}" would not open on a phone: its schema gives its fields other names, or takes something that is not JSON`,
    );
  }

  if (await handsOnMore(schema, data)) {
    throw new TypeError(
      `The page "${type}" hands on fields that it does not know, so too much could leave the server. Let its schema drop them. z.object() and v.object() do, and with ArkType write "+": "delete"`,
    );
  }

  return { type, data };
};
