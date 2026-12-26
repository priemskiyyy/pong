import { restate } from "src/engine/batching/restate";
import { joinReplies } from "src/engine/delivering/joinReplies";
import { readAnswer } from "src/engine/delivering/readAnswer";
import { toDoubt } from "src/engine/delivering/toDoubt";
import { toMessages } from "src/engine/delivering/toMessages";
import { reportThrow } from "src/engine/reportThrow";
import { isRemembered } from "src/engine/settling/isRemembered";
import { follow } from "src/engine/tracing/follow";
import { toTraced } from "src/engine/tracing/toTraced";
import { hashAddress } from "src/engine/values/hashAddress";
import { withPatience } from "src/engine/values/withPatience";
import type { Answered } from "src/types/internal/Answered";
import type { BatchAttempt } from "src/types/internal/BatchAttempt";
import type { BatchMember } from "src/types/internal/BatchMember";
import type { Engine } from "src/types/internal/Engine";
import type { Json } from "src/types/internal/Json";
import type { Reply } from "src/types/internal/Reply";
import type { Result } from "src/types/internal/Result";
import type { Outgoing } from "src/types/Outgoing";

/** Nothing was handed over, so it can wait like after a "busy". */
const NOT_SENT: Result = { status: "busy", after: null };

type Asked = { member: BatchMember; message: Outgoing<Json, Json> };

/** Hands a sealed batch to the provider, and reads what it says about each member. The same rules as for one alone. */
export const requestBatch = async (
  engine: Engine,
  { id, channel, sealed, lease, doubt }: BatchAttempt,
  members: BatchMember[],
): Promise<Answered[]> => {
  const { patience, now } = engine.environment;
  const { batch, confirms, remembers } = engine.app.channels.get(channel) ?? {};
  const time = now();
  const isReadable = members.every(({ body }) => body !== null);

  const answerAll = (result: Result) =>
    members.map((): Answered => ({ result, dead: [], isUnwanted: false }));

  const asked = members.flatMap((member): Asked[] => {
    const { body, request } = member;

    if (body === null) {
      return [];
    }

    return toMessages(request, body).map((message) => ({ member, message }));
  });

  const isMine = time <= lease.until - patience;

  const isSafe =
    doubt === null || isRemembered(sealed, remembers ?? null, time);

  if (
    batch === undefined ||
    batch === null ||
    confirms === undefined ||
    !isReadable ||
    !isMine ||
    !isSafe ||
    time >= sealed.expires
  ) {
    return restate(sealed, NOT_SENT);
  }

  // One request can break for several of them, and that is told once.
  const told = new Set<unknown>();

  const readOne = ({ delivery }: BatchMember, answer: unknown): Reply => {
    const report = (error: unknown) => {
      if (!told.has(error)) {
        told.add(error);
        reportThrow(engine, delivery, error);
      }
    };

    try {
      if (answer instanceof Error) {
        throw answer;
      }

      return readAnswer({ channel, confirms }, answer, report);
    } catch (error) {
      report(error);

      return toDoubt(error);
    }
  };

  const sendAll = async () => {
    try {
      const answers = await withPatience(patience, (signal) =>
        batch.send({
          key: `${channel}:${id}`,
          messages: asked.map(({ message }) => message),
          signal,
        }),
      );

      if (!Array.isArray(answers) || answers.length !== asked.length) {
        throw new TypeError(
          `batch.send of the channel "${channel}" has to answer once for each message, in the same order`,
        );
      }

      const read = asked.map(({ member, message }, index) => ({
        member,
        message,
        reply: readOne(member, answers[index]),
      }));

      const heard = await Promise.all(
        read.map(async ({ member, message, reply }) => ({
          member,
          address: await hashAddress(message.address),
          reply,
        })),
      );

      return members.map((member) =>
        joinReplies(
          { confirms, doubt },
          heard.filter((one) => one.member === member),
        ),
      );
    } catch (error) {
      const [first] = members;

      // It was one request, so it is told once.
      if (first !== undefined) {
        reportThrow(engine, first.delivery, error);
      }

      return answerAll(toDoubt(error));
    }
  };

  return follow(
    engine,
    {
      channel,
      batch: id,
      deliveries: members.map(({ delivery, request }) =>
        toTraced(
          engine.app,
          delivery,
          request,
          // From the first doubt on, the batch counts for all of them.
          doubt === null ? delivery.tries : sealed.tries,
        ),
      ),
    },
    sendAll,
  );
};
