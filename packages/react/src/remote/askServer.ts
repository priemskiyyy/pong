import type { PongReactOptions } from "src/types/PongReactOptions";

const PATIENCE = { seconds: 30 };

type Asked = { search?: string; body?: string };
type Fetch = NonNullable<PongReactOptions["fetch"]>;
type Init = Parameters<Fetch>[1];
type Answered = Awaited<ReturnType<Fetch>>;

const listOptions = (body: string | undefined, signal: AbortSignal): Init => {
  if (body === undefined) {
    return {
      method: "GET",
      headers: { accept: "application/json" },
      signal,
      keepalive: false,
    };
  }

  return {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
    },
    body,
    signal,
    // A tap on a message often opens another page, and this one is gone before the answer is there.
    keepalive: true,
  };
};

const addSearch = (url: string, search: string) => {
  const sign = url.includes("?") ? "&" : "?";

  return `${url}${sign}${search}`;
};

/** A page of somebody else is no JSON, and whoever reads the value says so. */
const readJson = async (answered: Answered) => {
  try {
    const value: unknown = await answered.json();

    return value;
  } catch {
    return null;
  }
};

/** One request, which ends after half a minute at the latest. A phone that wakes up may hold a line that is dead. */
export const askServer = async (
  { url, fetch = (to, init) => globalThis.fetch(to, init) }: PongReactOptions,
  { search, body }: Asked,
): Promise<{ status: number; value: unknown }> => {
  const controller = new AbortController();
  const target = search === undefined ? url : addSearch(url, search);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const tooLate = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(
        new Error(`${url} has not answered within ${PATIENCE.seconds} seconds`),
      );
      controller.abort();
    }, PATIENCE.seconds * 1000);
  });

  const ask = async () => {
    const response = await fetch(target, listOptions(body, controller.signal));

    if (response.status !== 200) {
      return { status: response.status, value: null };
    }

    return { status: response.status, value: await readJson(response) };
  };

  try {
    return await Promise.race([ask(), tooLate]);
  } finally {
    clearTimeout(timer);
  }
};
