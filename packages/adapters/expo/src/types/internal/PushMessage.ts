import type { Outgoing } from "@priemskiyyy/pong";
import type { PushAddress } from "src/types/PushAddress";
import type { PushContent } from "src/types/PushContent";

export type PushMessage = Outgoing<PushAddress, PushContent>;
