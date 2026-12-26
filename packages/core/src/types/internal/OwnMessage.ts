import type { AllData } from "src/types/internal/AllData";
import type { Around } from "src/types/internal/Around";
import type { Flat } from "src/types/internal/Flat";
import type { OpenData } from "src/types/internal/OpenData";

/** What the own content of a channel gets, with the secrets if the channel may carry them. */
export type OwnMessage<Target, Data, Person, Kinds> = Flat<
  (Target extends { "~pong": { types?: { secrets: "allowed" } | undefined } }
    ? AllData<Data>
    : OpenData<Data>) &
    Around<Data, Person, Kinds>
>;
