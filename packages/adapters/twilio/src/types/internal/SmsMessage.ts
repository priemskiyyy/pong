import type { Outgoing } from "@priemskiyyy/pong";
import type { SmsContent } from "src/types/SmsContent";

/** One SMS on its way to Twilio. */
export type SmsMessage = Outgoing<string, SmsContent, "link">;
