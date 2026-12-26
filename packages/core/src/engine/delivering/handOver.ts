import { requestProvider } from "src/engine/delivering/requestProvider";
import { learnAbout } from "src/engine/people/learnAbout";
import { finish } from "src/engine/settling/finish";
import type { Engine } from "src/types/internal/Engine";
import type { StoredDelivery } from "src/types/StoredDelivery";

/** From here on, it may have arrived. */
export const handOver = async (
  engine: Engine,
  leaving: StoredDelivery | null,
) => {
  if (leaving?.lifecycle.state !== "sending") {
    return;
  }

  const { lease, request, doubt } = leaving.lifecycle;
  const attempt = { delivery: leaving, lease, request, doubt };

  engine.witness?.handleLeave(leaving);

  const { result, ...learned } = await requestProvider(engine, attempt);

  await finish(engine, attempt, result);
  await learnAbout(engine, leaving, learned);
};
