import { z } from "zod";

export const OrderId = z.string().brand("OrderId");
export type OrderId = z.infer<typeof OrderId>;
