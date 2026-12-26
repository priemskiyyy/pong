import type { Hint } from "src/types/Hint";

/** Nobody could send to a person whose id is `never`, and that is what an unwritten type becomes here. */
export type NamedId<Read> = Read extends (ids: (infer Id)[]) => unknown
  ? [Id] extends [never]
    ? Hint<"Say what an id is, for example (ids: UserId[]) => ...">
    : unknown
  : unknown;
