import type { PersonRecord } from "src/types/internal/PersonRecord";
import type { Recipient } from "src/types/Recipient";

/** The person without everything that a channel or a plugin has no business with. */
export const getRecipient = (
  who: string,
  { id, locale, zone }: PersonRecord,
): Recipient => ({
  who,
  id,
  locale,
  zone,
});
