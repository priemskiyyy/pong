import { z } from "zod";

export const TeamId = z.string().brand("TeamId");
export type TeamId = z.infer<typeof TeamId>;
