import { z } from "zod";

export const MessageId = z.string().brand("MessageId");
export const RoomId = z.string().brand("RoomId");
export const UserId = z.string().brand("UserId");
export const Email = z.string().brand("Email");
export const Phone = z.string().brand("Phone");
