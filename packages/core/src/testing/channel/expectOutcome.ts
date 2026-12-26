import type { TestedChannel } from "src/testing/channel/TestedChannel";
import { expectSame } from "src/testing/store/expectSame";

/** Compares what became of the message to one person. The time and the id are left out, because no test can know them. */
export const expectOutcome = async (
  { world }: Pick<TestedChannel, "world">,
  id: string,
  expected: { status: string; reason?: string },
) => {
  const outcome = await world.explain(id);

  const found = {
    status: outcome?.status ?? "nothing",
    ...(outcome !== null && "reason" in outcome && { reason: outcome.reason }),
  };

  const thrown = world.errors.map((error) => `${error}`).join(", ");
  const why = thrown === "" ? "" : `. The channel threw: ${thrown}`;

  expectSame(`what became of the message${why}`, found, expected);
};
