import { z } from "zod";

export const MessageId = z.string().brand("MessageId");
export type MessageId = z.infer<typeof MessageId>;
