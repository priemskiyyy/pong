import { z } from "zod";

export const UserId = z.string().brand("UserId");
export type UserId = z.infer<typeof UserId>;
