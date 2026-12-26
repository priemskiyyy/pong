import { weigh } from "src/races/choices/weigh";
import type { ProviderRequest } from "src/races/types/ProviderRequest";
import type { Told } from "src/races/types/Told";
import type { Weighed } from "src/races/types/Weighed";

const TOLD: Told[] = ["delivered", "address-gone", "complained"];
const MAX = 2;

/** What the provider can tell later about something that it took. */
export const listWebhooks = ({ number, told }: ProviderRequest): Weighed[] => {
  if (told.length >= MAX) {
    return [];
  }

  return TOLD.flatMap((one) =>
    weigh(10, [{ type: "tell", request: number, told: one }]),
  );
};
