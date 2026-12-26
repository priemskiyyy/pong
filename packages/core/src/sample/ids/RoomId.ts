import { z } from "zod";

export const RoomId = z.string().brand("RoomId");
export type RoomId = z.infer<typeof RoomId>;
