import { z } from "zod";

export const Phone = z.string().brand("Phone");
export type Phone = z.infer<typeof Phone>;
