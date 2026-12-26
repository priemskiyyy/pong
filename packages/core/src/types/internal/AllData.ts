import type { LoadedValue } from "src/types/internal/LoadedValue";

/** Everything, with the secrets. Only for a channel that may carry them. */
export type AllData<Data> = {
  [Name in keyof Data]: LoadedValue<Data[Name]>;
};
