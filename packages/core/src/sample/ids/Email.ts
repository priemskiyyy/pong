import { z } from "zod";

export const Email = z.string().brand("Email");
export type Email = z.infer<typeof Email>;
