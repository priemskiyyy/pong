import type { TestedChannel } from "src/testing/channel/TestedChannel";
import { expectSame } from "src/testing/store/expectSame";

/** Nobody knows what became of the message, and Pong says so. Whether the channel stopped waiting itself makes no difference. */
export const expectUnknown = async (
  { world }: Pick<TestedChannel, "world">,
  id: string,
) => {
  const outcome = await world.explain(id);

  expectSame("what became of the message", outcome?.status, "indeterminate");
};
