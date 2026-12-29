import { describeDecision, Grant, me, resource } from "@priemskiyyy/grant";
import type { Decision } from "@priemskiyyy/grant";
import { note } from "src/contracts/note.fixture";
import type { Outcome } from "src/index";
import { notification } from "src/sample/pong";
import { expectTypeOf } from "vitest";

type Room = { id: string; name: string };

const grant = new Grant({
  resources: {
    room: resource<Room>()({
      can: ["read", "rename"],
      roles: { member: { read: { id: me }, rename: "always" } },
      never: { rename: { archived: { name: "Archive" } } },
    }),
  },
});

const rights = grant.with({ who: { id: "bob" }, held: [] });

/** The answers of grant as they are, and nothing that only looks like one. */
export const verifyAccess = () => {
  notification({
    ...note,
    channels: { push: "now" },
    access: ({ room }) => rights.room.rename(room),
  });

  notification({
    ...note,
    channels: { push: "now" },
    access: async ({ to, room }) => {
      const outcome = await grant.for(to.id);

      if (outcome.status === "unavailable") {
        throw outcome.error;
      }

      return outcome.rights.room.read(room);
    },
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error whether there is any room at all says nothing about this one
    access: () => rights.room.read.ever(),
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error nobody asked about a room
    access: () => rights.room.read,
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error what was loaded is no answer yet
    access: ({ to }) => grant.for(to.id),
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error a word that nobody knows
    access: () => ({ status: "maybe" }),
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error a no says why
    access: () => ({ status: "no" }),
  });

  notification({
    ...note,
    channels: { push: "now" },
    // @ts-expect-error a message that is no longer true is nobody's right
    relevant: ({ room }) => rights.room.read(room),
  });
};

/** What the history keeps goes back into grant, so its own words work for it. */
export const verifyDecision = (outcome: Outcome<"limits">) => {
  if (!("decision" in outcome)) {
    return null;
  }

  expectTypeOf(outcome.by).toEqualTypeOf<"access">();
  expectTypeOf(outcome.decision).toExtend<Decision>();

  return describeDecision(outcome.decision);
};
