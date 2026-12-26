import { listSwitches } from "src/engine/answering/listSwitches";
import { readQuestion } from "src/engine/answering/readQuestion";
import { toResponse } from "src/engine/answering/toResponse";
import { readInbox } from "src/engine/person/readInbox";
import type { Asking } from "src/types/internal/Asking";
import type { Engine } from "src/types/internal/Engine";

export const answerQuestion = async (
  engine: Engine,
  { who, person, badge }: Asking,
  search: URLSearchParams,
) => {
  const question = readQuestion(search);

  if (question === null) {
    return toResponse(400, {
      error: "Ask for ?show=inbox, or for ?show=settings",
    });
  }

  if (question.show === "inbox") {
    const page = await readInbox(engine, person, question);

    return toResponse(200, { person: badge, ...page });
  }

  const choices = await engine.store.transaction(({ preferences }) =>
    preferences.read(person),
  );

  return toResponse(200, {
    person: badge,
    ...listSwitches(engine.app, who, choices),
  });
};
