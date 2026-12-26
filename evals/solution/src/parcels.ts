import type { served } from "src/server";

type Id = { id: string };

export const tellAtTheDoor = (
  notify: (typeof served)["notify"],
  { to, parcel }: { to: Id; parcel: Id },
) => notify.parcels.atTheDoor({ to, parcel }, { tx: "none" });
