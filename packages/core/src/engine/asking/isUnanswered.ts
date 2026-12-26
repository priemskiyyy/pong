import type { Receipt } from "src/types/internal/Receipt";

/** Can the provider still tell what became of it? */
export const isUnanswered = ({ id, said }: Receipt) =>
  id !== null && said === null;
