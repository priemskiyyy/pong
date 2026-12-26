import * as chat from "src/chat.notifications";
import * as comments from "src/comments.notifications";
import * as invitations from "src/invitations.notifications";
import * as parcels from "src/parcels.notifications";
import { serve } from "src/pong";
import * as summaries from "src/summaries.notifications";

export const served = serve({
  chat,
  comments,
  invitations,
  parcels,
  summaries,
});
export const { notify, worker, person } = served;
