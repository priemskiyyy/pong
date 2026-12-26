import { answerOrder } from "src/engine/answering/answerOrder";
import { answerQuestion } from "src/engine/answering/answerQuestion";
import { toResponse } from "src/engine/answering/toResponse";
import { readWho } from "src/engine/person/readWho";
import { hashText } from "src/engine/values/hashText";
import type { Engine } from "src/types/internal/Engine";

/** Answers the hooks of the app. Who asks, the server knows from its own session, and never from the request. */
export const createRespond =
  (engine: Engine) =>
  async (request: Request, { as }: { as: object }) => {
    const { who, person } = readWho(as);

    // The app says it back when it changes something. So nobody changes anything for whoever has signed in since.
    const me = { who, person, badge: await hashText(person) };

    if (request.method === "GET") {
      return answerQuestion(engine, me, new URL(request.url).searchParams);
    }

    if (request.method === "POST") {
      return answerOrder(engine, me, request);
    }

    return toResponse(
      405,
      { error: "Ask with GET, and change something with POST" },
      { allow: "GET, POST" },
    );
  };
