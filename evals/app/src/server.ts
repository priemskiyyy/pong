import * as chat from "src/chat.notifications";
import { serve } from "src/pong";

export const served = serve({ chat });
export const { notify, worker, person } = served;
