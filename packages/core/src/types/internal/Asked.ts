import type { Json } from "src/types/internal/Json";
import type { PersonRecord } from "src/types/internal/PersonRecord";
import type { Told } from "src/types/internal/Told";
import type { Verdict } from "src/types/internal/Verdict";

/** What was found out about the person: where it goes, or why not now. */
export type Asked =
  | {
      status: "go";
      person: PersonRecord;
      addresses: Json[];
      /** The line of these addresses, if its provider takes only so many in a while. */
      line: string | null;
      told: Told;
    }
  | Exclude<Verdict, { status: "go" }>;
