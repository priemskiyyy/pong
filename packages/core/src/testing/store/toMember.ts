import type { Member } from "src/types/internal/Member";

/** A message as a delivery carries it. */
export const toMember = (id: string, change: Partial<Member> = {}): Member => ({
  id,
  expires: 9000,
  threw: 0,
  stopped: null,
  ...change,
});
