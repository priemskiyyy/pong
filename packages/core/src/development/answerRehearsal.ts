import { isTrouble } from "src/development/isTrouble";
import { readOutbox } from "src/development/outbox/readOutbox";
import { SCRIPT } from "src/development/page/SCRIPT";
import { showRehearsal } from "src/development/page/showRehearsal";
import { TROUBLES } from "src/development/TROUBLES";
import type { Jump } from "src/development/types/Jump";
import type { PageAnswer } from "src/development/types/PageAnswer";
import type { PageRequest } from "src/development/types/PageRequest";
import type { Stage } from "src/development/types/Stage";
import { CENTURY } from "src/engine/time/CENTURY";
import { toMilliseconds } from "src/engine/values/toMilliseconds";
import { PongError } from "src/utils/PongError";

const DONE: PageAnswer = { type: "done", open: "/" };

const refuse = (sentence: string): PageAnswer => ({
  type: "refused",
  status: 400,
  sentence,
});

/** Where the clock should go from wherever it stands, or a sentence that says why it cannot. */
const readJump = (fields: URLSearchParams): Jump | string => {
  const to = fields.get("to");

  if (to !== null) {
    const time = Date.parse(to);

    if (Number.isNaN(time)) {
      return `"${to}" is no time. Write one like 2026-12-24T15:00:00Z`;
    }

    return () => time;
  }

  try {
    const duration = toMilliseconds(fields.get("by"));

    return (now) => now + duration;
  } catch (error) {
    if (error instanceof PongError) {
      return error.message;
    }

    throw error;
  }
};

const skip = async (
  { loop, engine }: Stage,
  fields: URLSearchParams,
): Promise<PageAnswer> => {
  if (fields.get("by") === "next") {
    await loop.skipToNext();

    return DONE;
  }

  const jump = readJump(fields);

  if (typeof jump === "string") {
    return refuse(jump);
  }

  if (jump(engine.environment.now()) > Date.now() + CENTURY) {
    return refuse(
      "This clock never goes back, so it goes no further than a hundred years",
    );
  }

  await loop.skip(jump);

  return DONE;
};

const fail = (
  { standIns }: Stage,
  channel: string | null,
  how: string | null,
): PageAnswer => {
  const standIn = standIns.get(`${channel}`);

  if (standIn === undefined) {
    return refuse(
      `There is no channel "${channel}". Write one of: ${[...standIns.keys()].join(", ")}`,
    );
  }

  if (!isTrouble(how)) {
    return refuse(
      `Nothing can fail like "${how}". Write one of: ${Object.keys(TROUBLES).join(", ")}`,
    );
  }

  standIn.next(how);

  return DONE;
};

/** Everything that the page of `development()` can be asked. */
export const answerRehearsal = async (
  stage: Stage,
  { method, path, search, fields }: PageRequest,
): Promise<PageAnswer> => {
  if (method === "GET" && path === "/") {
    return {
      type: "page",
      body: showRehearsal(await readOutbox(stage), {
        open: search.get("open"),
        channels: [...stage.standIns.keys()],
      }),
    };
  }

  if (method === "GET" && path === "/outbox.json") {
    return { type: "data", body: await readOutbox(stage) };
  }

  if (method === "GET" && path === "/page.js") {
    return { type: "script", body: SCRIPT };
  }

  if (method === "POST" && path === "/skip") {
    return skip(stage, fields);
  }

  if (method === "POST" && path === "/fail") {
    return fail(stage, fields.get("channel"), fields.get("how"));
  }

  return {
    type: "refused",
    status: 404,
    sentence:
      "There is GET /, GET /outbox.json, POST /skip with by=1h, by=next or to=2026-12-24T15:00:00Z, and POST /fail with channel=email and how=busy",
  };
};
