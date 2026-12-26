import type { Email, MessageId, Phone, RoomId, UserId } from "src/ids";
import type { z } from "zod";

type Id<Schema extends z.ZodType> = z.infer<Schema>;

type User = {
  id: Id<typeof UserId>;
  name: string;
  locale: string;
  zone: string;
  email: Id<typeof Email> | null;
  phone: Id<typeof Phone> | null;
};

/** The database of an app with one room called "Design", in which Ann writes. */
export const db = {
  messages: async (ids: Id<typeof MessageId>[]) =>
    ids.map((id) => ({
      id,
      text: "The logo is ready",
      author: { name: "Ann" },
    })),
  rooms: async (ids: Id<typeof RoomId>[]) =>
    ids.map((id) => ({ id, name: "Design" })),
  users: async (ids: Id<typeof UserId>[]): Promise<User[]> =>
    ids.map((id) => ({
      id,
      name: "Bob",
      locale: "en",
      zone: "Europe/Berlin",
      email: null,
      phone: null,
    })),
  /** What everybody has the app on. */
  devices: async (ids: Id<typeof UserId>[]) =>
    new Map(ids.map((id) => [id, [{ token: "ExponentPushToken[bob]" }]])),
  deleteDevice: async (_device: { token: string }) => {},
  canRead: async (
    _user: { id: Id<typeof UserId> },
    _message: { id: Id<typeof MessageId> },
  ) => true,
  openTasks: async (_user: Id<typeof UserId>) => 1,
  transaction: async <Result>(run: (tx: { memory: true }) => Promise<Result>) =>
    run({ memory: true }),
};
