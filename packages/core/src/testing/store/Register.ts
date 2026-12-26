import type { Tested } from "src/testing/store/Tested";

export type Register = (
  name: string,
  test: (tested: Tested) => Promise<void>,
) => void;
