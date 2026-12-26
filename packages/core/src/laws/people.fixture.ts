import { Email } from "src/sample/ids/Email";
import { MessageId } from "src/sample/ids/MessageId";
import { OrderId } from "src/sample/ids/OrderId";
import { Phone } from "src/sample/ids/Phone";
import { RoomId } from "src/sample/ids/RoomId";
import { TeamId } from "src/sample/ids/TeamId";
import { UserId } from "src/sample/ids/UserId";

type User = {
  id: UserId;
  name: string;
  locale: "en" | "uk";
  zone: string;
  addresses: {
    push: { token: string }[];
    email: Email | null;
    sms: Phone | null;
    inbox: UserId;
  };
};

/** Somebody whose addresses all say whose they are. */
export const toUser = (
  name: string,
  {
    zone = "UTC",
    ...addresses
  }: { zone?: string } & Partial<User["addresses"]> = {},
): User => ({
  id: UserId.parse(name),
  name,
  locale: "en",
  zone,
  addresses: {
    push: [{ token: name }],
    email: Email.parse(`${name}@example.com`),
    sms: Phone.parse(`+49 ${name}`),
    inbox: UserId.parse(name),
    ...addresses,
  },
});

export const bob = toUser("bob");
export const ann = toUser("ann");
export const eve = toUser("eve");

export const ops = {
  id: TeamId.parse("ops"),
  locale: "en",
  zone: "UTC",
  addresses: { slack: "C1" },
};

export const guest = {
  id: Email.parse("new@person.example"),
  locale: "en",
  zone: "UTC",
  addresses: { email: Email.parse("new@person.example") },
};

export const design = { id: RoomId.parse("design") };
export const chair = { id: OrderId.parse("o1") };
export const toMessage = (id: string) => ({ id: MessageId.parse(id) });

export const noon = new Date("2026-12-23T12:00:00Z");
export const none = { tx: "none" } satisfies { tx: "none" };

export const planned = (at: string) => ({ ...none, at: new Date(at) });
