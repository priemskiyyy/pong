import type {
  Answer,
  Confirms,
  Opens,
  Outgoing,
  Rate,
  StandardSchema,
} from "@priemskiyyy/pong";
import type { PushAddress } from "src/types/PushAddress";

/**
 * Everything of a push channel but its words and what it opens. Made by `sendWithExpo()`, for `channel()`.
 *
 * @example
 * ```ts
 * const sender: ExpoSender<{ title: string; body: string }, "page"> = sendWithExpo(options);
 * ```
 */
export type ExpoSender<Content, Opening extends Opens> = {
  address: StandardSchema<PushAddress>;
  send: (
    message: Outgoing<PushAddress, Content, Opening>,
  ) => Promise<Answer<Exclude<Confirms, string>>>;
  batch: {
    max: number;
    send: (batch: {
      messages: Outgoing<PushAddress, Content, Opening>[];
    }) => Promise<(Answer<Exclude<Confirms, string>> | Error)[]>;
  };
  confirms: Exclude<Confirms, string>;
  rate?: { total: Rate };
};
