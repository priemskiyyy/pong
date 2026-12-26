import type { Flat } from "src/types/internal/Flat";
import type { SentValue } from "src/types/internal/SentValue";

type Needed<Data> = {
  -readonly [
    Name in keyof Data as undefined extends SentValue<Data[Name]> ? never : Name
  ]: SentValue<Data[Name]>;
};

type Optional<Data> = {
  -readonly [
    Name in keyof Data as undefined extends SentValue<Data[Name]> ? Name : never
  ]?: SentValue<Data[Name]>;
};

/** What the caller passes. A field that may be missing, or has a default, can be left out. */
export type SentData<Data> = Flat<Needed<Data> & Optional<Data>>;
