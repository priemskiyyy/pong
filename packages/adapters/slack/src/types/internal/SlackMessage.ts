import type { Outgoing } from "@priemskiyyy/pong";
import type { SlackContent } from "src/types/SlackContent";

/** One message on its way to Slack. */
export type SlackMessage = Outgoing<string, SlackContent, "link">;
