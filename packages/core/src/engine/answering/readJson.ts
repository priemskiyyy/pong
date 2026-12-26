import { readText } from "src/engine/answering/readText";
import { isRecord } from "src/engine/values/isRecord";

/** What stands in the request, or `null` if that is no object. */
export const readJson = async (request: Request) => {
  const text = await readText(request);

  if (text === null) {
    return null;
  }

  try {
    const body: unknown = JSON.parse(text);

    if (isRecord(body)) {
      return body;
    }

    return null;
  } catch {
    return null;
  }
};
