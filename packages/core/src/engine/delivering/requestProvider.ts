import { joinReplies } from "src/engine/delivering/joinReplies";
import { readAnswer } from "src/engine/delivering/readAnswer";
import { readBody } from "src/engine/delivering/readBody";
import { toDoubt } from "src/engine/delivering/toDoubt";
import { toMessages } from "src/engine/delivering/toMessages";
import { reportThrow } from "src/engine/reportThrow";
import { isRemembered } from "src/engine/settling/isRemembered";
import { follow } from "src/engine/tracing/follow";
import { toTraced } from "src/engine/tracing/toTraced";
import { hashAddress } from "src/engine/values/hashAddress";
import { withPatience } from "src/engine/values/withPatience";
import type { Answered } from "src/types/internal/Answered";
import type { Attempt } from "src/types/internal/Attempt";
import type { Body } from "src/types/internal/Body";
import type { Engine } from "src/types/internal/Engine";
import type { Reply } from "src/types/internal/Reply";
import type { Outgoing } from "src/types/Outgoing";

/** Nothing was handed over, so it can wait like after a "busy". */
const NOT_SENT: Answered = {
  result: { status: "busy", after: null },
  dead: [],
  isUnwanted: false,
};

/** Hands the frozen request to the provider, once for each address, and reads what it says. Whatever throws after that means that nobody knows. */
export const requestProvider = async (
  engine: Engine,
  { delivery, lease, request, doubt }: Attempt,
): Promise<Answered> => {
  const { app, environment } = engine;
  const { patience, now } = environment;
  const { channel } = delivery;
  const implementation = app.channels.get(channel);

  if (implementation === undefined) {
    return NOT_SENT;
  }

  const { confirms } = implementation;
  const report = (error: unknown) => reportThrow(engine, delivery, error);

  const read = async (): Promise<Body | null> => {
    try {
      return await withPatience(patience, () => readBody(app, request));
    } catch (error) {
      report(error);

      return null;
    }
  };

  const body = await read();

  // Opening it can take a while, so everything that depends on the time comes after it.
  const time = now();
  const isMine = time <= lease.until - patience;

  const isSafe =
    doubt === null || isRemembered(request, implementation.remembers, time);

  // Without enough time left, somebody else may take over while the provider still works.
  if (body === null || !isMine || !isSafe || time >= request.expires) {
    return NOT_SENT;
  }

  const send = async (message: Outgoing): Promise<Reply> => {
    try {
      const answer = await withPatience(patience, (signal) =>
        implementation.send({ ...message, signal }),
      );

      return readAnswer({ channel, confirms }, answer, report);
    } catch (error) {
      report(error);

      return toDoubt(error);
    }
  };

  // All at the same time, so that the lease is long enough for any number of them.
  const sendAll = async (): Promise<[Answered]> => [
    joinReplies(
      { confirms, doubt },
      await Promise.all(
        toMessages(request, body).map(async (message) => {
          const reply = await send(message);

          return { address: await hashAddress(message.address), reply };
        }),
      ),
    ),
  ];

  const [answered] = await follow(
    engine,
    {
      channel,
      batch: null,
      deliveries: [toTraced(app, delivery, request, delivery.tries)],
    },
    sendAll,
  );

  return answered;
};
