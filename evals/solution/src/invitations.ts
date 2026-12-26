import type { served } from "src/server";

export const invite = (
  notify: (typeof served)["notify"],
  { email, team }: { email: string; team: string },
) => notify.invitations.invited({ to: { id: email }, team }, { tx: "none" });
