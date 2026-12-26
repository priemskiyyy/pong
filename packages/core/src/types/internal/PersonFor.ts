import type { KindOfSomeone } from "src/types/internal/KindOfSomeone";
import type { Reach } from "src/types/internal/Reach";
import type { Person } from "src/types/Person";

/** One `Person` for each kind that `who` can be, with only the channels that reach this kind. */
export type PersonFor<Features, Channels, Recipients, Who, Unlocked> =
  Who extends unknown
    ? Person<
        Features,
        Pick<
          Channels,
          Reach<Recipients[KindOfSomeone<Who> & keyof Recipients], Channels>
        >,
        KindOfSomeone<Who>,
        Unlocked
      >
    : never;
