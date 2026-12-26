import type { Outgoing } from "@priemskiyyy/pong";
import type { PlainEmail } from "src/types/internal/PlainEmail";

export type EmailMessage = Outgoing<string, PlainEmail>;
