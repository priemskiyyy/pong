import type { ChannelPlan } from "src/types/internal/ChannelPlan";
import type { FieldImplementation } from "src/types/internal/FieldImplementation";
import type { Values } from "src/types/internal/Values";
import type { Kind } from "src/types/Kind";

/** A notification as the engine sees it. Every time is in milliseconds. */
export type NotificationImplementation = {
  kind: Kind;
  who: string;
  fields: Map<string, FieldImplementation>;
  access: "everyone" | ((message: Values) => unknown);
  channels: Map<string, ChannelPlan>;
  content: (message: Values) => unknown;
  group: { by: (message: Values) => unknown; within: number } | null;
  unique: ((message: Values) => unknown) | null;
  expires: number;
  relevant: ((message: Values) => unknown) | null;
  limit: { max: number; within: number } | null;
  again: { after: number } | null;
};
