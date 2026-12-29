import { Grant, resource } from "@priemskiyyy/grant";

type Room = { id: string; name: string };

export const grant = new Grant({
  resources: {
    room: resource<Room>()({ can: ["read"], roles: { member: ["read"] } }),
  },
});
