import type { TestedChannel } from "src/testing/channel/TestedChannel";

export type RegisterChannelTest = (
  name: string,
  test: (tested: TestedChannel) => Promise<void>,
) => void;
