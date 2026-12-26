import type { Email } from "src/sample/ids/Email";
import type { MessageId } from "src/sample/ids/MessageId";
import type { OrderId } from "src/sample/ids/OrderId";
import type { Phone } from "src/sample/ids/Phone";
import type { RoomId } from "src/sample/ids/RoomId";
import type { UserId } from "src/sample/ids/UserId";

type Message = { id: MessageId; text: string; from: { name: string } };
type Room = { id: RoomId; name: string };
type Order = { id: OrderId; name: string; total: number };

type User = {
  id: UserId;
  name: string;
  locale: "en" | "uk";
  zone: string;
  tokens: { token: string }[];
  email: Email | null;
  phone: Phone | null;
};

export type Database = {
  messages: (ids: MessageId[]) => Promise<Message[]>;
  rooms: (ids: RoomId[]) => Promise<Room[]>;
  orders: (ids: OrderId[]) => Promise<Order[]>;
  users: (ids: UserId[]) => Promise<User[]>;
  canRead: (
    user: { id: UserId },
    message: { id: MessageId },
  ) => Promise<boolean>;
  invoice: { pdf: (order: { id: OrderId }) => Promise<Uint8Array> };
};
