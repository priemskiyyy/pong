import type { PersonOf } from "src/types/internal/PersonOf";

/** A test that does not care about dead addresses does not have to say what happens to them. */
type Tested<Person> = Person extends { gone: infer Gone }
  ? Omit<Person, "gone"> & { gone?: Gone }
  : Person;

/** The people of a test, by kind. */
export type PeopleOf<App> = App extends {
  "~pong": { types?: { recipients: infer Recipients } | undefined };
}
  ? {
      [Recipient in keyof Recipients]?: Tested<
        PersonOf<Recipients[Recipient]>
      >[];
    }
  : never;
