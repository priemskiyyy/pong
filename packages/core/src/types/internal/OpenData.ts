import type { LoadedValue } from "src/types/internal/LoadedValue";
import type { OpenFields } from "src/types/internal/OpenFields";

/** What everybody may read: the loaded entities and the parsed values, without the secrets. */
export type OpenData<Data> = {
  [Name in keyof OpenFields<Data>]: LoadedValue<OpenFields<Data>[Name]>;
};
