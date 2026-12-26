import type { MessageId } from "src/sample/ids/MessageId";
import type { OrderId } from "src/sample/ids/OrderId";
import type { RoomId } from "src/sample/ids/RoomId";
import type { TeamId } from "src/sample/ids/TeamId";
import type { UserId } from "src/sample/ids/UserId";

/** What a caller has at hand when something is sent. */
export declare const given: {
  tx: { memory: true };
  bob: { id: UserId; name: string };
  ann: { id: UserId };
  ops: { id: TeamId };
  message: { id: MessageId; text: string };
  room: { id: RoomId };
  order: { id: OrderId };
  attempt: { id: string };
  tomorrow: Date;
};
