import { db } from "src/sample/db";
import type { Email } from "src/sample/ids/Email";
import type { TeamId } from "src/sample/ids/TeamId";
import type { UserId } from "src/sample/ids/UserId";

export const people = {
  user: async (ids: UserId[]) => {
    const users = await db.users(ids);

    return users.map(({ tokens, email, phone, ...user }) => ({
      ...user,
      addresses: { push: tokens, email, sms: phone, inbox: user.id },
    }));
  },
  team: async (ids: TeamId[]) =>
    ids.map((id) => ({
      id,
      locale: "en",
      zone: "UTC",
      addresses: { slack: "C1" },
    })),
  guest: async (ids: Email[]) =>
    ids.map((id) => ({
      id,
      locale: "en",
      zone: "UTC",
      addresses: { email: id },
    })),
};
