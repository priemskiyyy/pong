/** No page of an inbox is longer. */
const MOST = 100;
const PAGE = 20;

type Question =
  | { show: "inbox"; before?: { id: string }; max: number }
  | { show: "settings" };

/** What the app wants to see. `null` if that makes no sense. */
export const readQuestion = (search: URLSearchParams): Question | null => {
  const show = search.get("show");

  if (show === "settings") {
    return { show };
  }

  if (show !== "inbox") {
    return null;
  }

  const max = Number.parseInt(search.get("max") ?? `${PAGE}`, 10);
  const before = search.get("before");

  if (!(max > 0)) {
    return null;
  }

  return {
    show,
    max: Math.min(max, MOST),
    ...(before !== null && { before: { id: before } }),
  };
};
