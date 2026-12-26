import type { StoredRequest } from "src/types/internal/StoredRequest";

/** The clock of the provider is not ours. */
const SAFETY = 0.9;

/** Does the provider still know this key at that moment? Only then can the same request go out again without being sent twice. */
export const isRemembered = (
  { began, expires }: Pick<StoredRequest, "began" | "expires">,
  remembers: number | null,
  at: number,
) => remembers !== null && at < began + remembers * SAFETY && at < expires;
