import type { Database } from "src/sample/Database";
import { Email } from "src/sample/ids/Email";
import { MessageId } from "src/sample/ids/MessageId";
import { OrderId } from "src/sample/ids/OrderId";
import { Phone } from "src/sample/ids/Phone";
import { RoomId } from "src/sample/ids/RoomId";
import { UserId } from "src/sample/ids/UserId";

const from = { name: "Ann" };

const messages = [
  { id: MessageId.parse("m1"), text: "See you at five?", from },
  { id: MessageId.parse("m2"), text: "Or six", from },
  { id: MessageId.parse("m3"), text: "Bring the sketches", from },
  { id: MessageId.parse("hidden"), text: "Not for Bob", from },
];

const rooms = [{ id: RoomId.parse("design"), name: "Design" }];
const orders = [{ id: OrderId.parse("o1"), name: "Blue chair", total: 120 }];

const users: Awaited<ReturnType<Database["users"]>> = [
  {
    id: UserId.parse("bob"),
    name: "Bob",
    locale: "en",
    zone: "Europe/Berlin",
    tokens: [{ token: "t1" }],
    email: Email.parse("bob@example.com"),
    phone: Phone.parse("+491"),
  },
  {
    id: UserId.parse("ann"),
    name: "Ann",
    locale: "en",
    zone: "America/New_York",
    tokens: [],
    email: null,
    phone: Phone.parse("+1555"),
  },
];

/** A tiny database, so that the sample app really runs. */
export const db: Database = {
  messages: async (ids) => messages.filter(({ id }) => ids.includes(id)),
  rooms: async (ids) => rooms.filter(({ id }) => ids.includes(id)),
  orders: async (ids) => orders.filter(({ id }) => ids.includes(id)),
  users: async (ids) => users.filter(({ id }) => ids.includes(id)),
  canRead: async (_user, { id }) => id !== "hidden",
  invoice: { pdf: async () => new Uint8Array([37, 80, 68, 70]) },
};
